use std::time::Duration;

use async_trait::async_trait;
use serde_json::json;

use crate::ai::json_extract::parse_json_response;
use crate::ai::openai::{extract_api_error_message, RawExtractedJob};
use crate::ai::prompts::{
    build_cv_tailoring_user_prompt, build_cv_translation_user_prompt,
    build_job_extraction_user_prompt, build_profile_extraction_user_prompt,
    build_template_generation_user_prompt, CV_TAILORING_SYSTEM_PROMPT,
    CV_TRANSLATION_SYSTEM_PROMPT, JOB_EXTRACTION_SYSTEM_PROMPT, PROFILE_EXTRACTION_SYSTEM_PROMPT,
    TEMPLATE_GENERATION_SYSTEM_PROMPT,
};
use crate::ai::provider::{
    AiProvider, CvTranslationInput, JobExtractionInput, ProfileExtractionInput,
    ProviderRuntimeConfig, RawExtractedProfile, RawGeneratedTemplate, RawTailoredCvOutput,
    RawTranslatedCv, TailorCvInput, TemplateGenerationInput,
};
use crate::domain::job::JobPosting;
use crate::domain::settings::ProviderMetadata;
use crate::error::{AppError, AppResult};
use crate::security::url_guard::validate_provider_base_url;

const DEFAULT_BASE_URL: &str = "https://api.anthropic.com";
const ANTHROPIC_VERSION: &str = "2023-06-01";
const REQUEST_TIMEOUT_SECS: u64 = 150;

pub struct AnthropicProvider;

impl AnthropicProvider {
    pub fn new() -> Self {
        Self
    }

    async fn invoke_messages(
        &self,
        config: &ProviderRuntimeConfig,
        system_prompt: &str,
        user_prompt: &str,
    ) -> AppResult<String> {
        let api_key = config.api_key.as_deref().ok_or_else(|| {
            AppError::AiProvider(
                "Anthropic API key is not configured. Add it in Settings -> AI Provider.".into(),
            )
        })?;

        let base_url = config.base_url.as_deref().unwrap_or(DEFAULT_BASE_URL);
        let validated = validate_provider_base_url(base_url)?;
        let endpoint = format!("{}/v1/messages", validated.as_str().trim_end_matches('/'));

        let client = reqwest::Client::builder()
            .timeout(Duration::from_secs(REQUEST_TIMEOUT_SECS))
            .build()
            .map_err(|e| AppError::AiProvider(format!("Failed to build HTTP client: {e}")))?;

        let body = json!({
            "model": config.model,
            "max_tokens": 4096,
            "temperature": 0.2,
            "system": system_prompt,
            "messages": [
                { "role": "user", "content": user_prompt }
            ]
        });

        let resp = client
            .post(&endpoint)
            .header("x-api-key", api_key.trim())
            .header("anthropic-version", ANTHROPIC_VERSION)
            .header(reqwest::header::CONTENT_TYPE, "application/json")
            .json(&body)
            .send()
            .await
            .map_err(|e| AppError::AiProvider(format!("Failed to reach Anthropic API: {e}")))?;

        let status = resp.status();
        let text = resp
            .text()
            .await
            .map_err(|e| AppError::AiProvider(format!("Failed reading Anthropic response: {e}")))?;

        if !status.is_success() {
            return Err(AppError::AiProvider(format!(
                "Anthropic returned HTTP {}: {}",
                status.as_u16(),
                extract_api_error_message(&text)
            )));
        }

        let parsed: serde_json::Value = serde_json::from_str(&text)
            .map_err(|e| AppError::AiProvider(format!("Invalid JSON from Anthropic: {e}")))?;

        parsed["content"]
            .as_array()
            .and_then(|blocks| {
                blocks.iter().find_map(|b| {
                    if b.get("type").and_then(|t| t.as_str()) == Some("text") {
                        b.get("text").and_then(|t| t.as_str()).map(ToString::to_string)
                    } else {
                        None
                    }
                })
            })
            .ok_or_else(|| {
                AppError::AiProvider("Anthropic returned an empty text response.".into())
            })
    }
}

impl Default for AnthropicProvider {
    fn default() -> Self {
        Self::new()
    }
}

#[async_trait]
impl AiProvider for AnthropicProvider {
    fn id(&self) -> &'static str {
        "anthropic"
    }

    fn metadata(&self) -> ProviderMetadata {
        ProviderMetadata {
            id: self.id().to_string(),
            name: "Anthropic (Claude)".to_string(),
            description: "Claude Sonnet and Haiku via the Anthropic Messages API.".to_string(),
            default_model: "claude-sonnet-4-20250514".to_string(),
            suggested_models: vec![
                "claude-sonnet-4-20250514".to_string(),
                "claude-3-5-haiku-latest".to_string(),
                "claude-3-7-sonnet-latest".to_string(),
            ],
            requires_api_key: true,
            supports_custom_base_url: true,
            default_base_url: Some(DEFAULT_BASE_URL.to_string()),
            is_offline: false,
            oauth: None,
        }
    }

    async fn extract_job(
        &self,
        input: &JobExtractionInput,
        config: &ProviderRuntimeConfig,
    ) -> AppResult<JobPosting> {
        let user_prompt = build_job_extraction_user_prompt(input);
        let content = self
            .invoke_messages(config, JOB_EXTRACTION_SYSTEM_PROMPT, &user_prompt)
            .await?;
        let raw: RawExtractedJob = parse_json_response(&content)?;
        Ok(raw.into_job_posting(input))
    }

    async fn extract_profile(
        &self,
        input: &ProfileExtractionInput,
        config: &ProviderRuntimeConfig,
    ) -> AppResult<RawExtractedProfile> {
        let user_prompt = build_profile_extraction_user_prompt(input);
        let content = self
            .invoke_messages(config, PROFILE_EXTRACTION_SYSTEM_PROMPT, &user_prompt)
            .await?;
        parse_json_response(&content)
    }

    async fn tailor_cv(
        &self,
        input: &TailorCvInput,
        config: &ProviderRuntimeConfig,
    ) -> AppResult<RawTailoredCvOutput> {
        let user_prompt = build_cv_tailoring_user_prompt(input);
        let content = self
            .invoke_messages(config, CV_TAILORING_SYSTEM_PROMPT, &user_prompt)
            .await?;
        parse_json_response(&content)
    }

    async fn generate_template(
        &self,
        input: &TemplateGenerationInput,
        config: &ProviderRuntimeConfig,
    ) -> AppResult<RawGeneratedTemplate> {
        let user_prompt = build_template_generation_user_prompt(input);
        let content = self
            .invoke_messages(config, TEMPLATE_GENERATION_SYSTEM_PROMPT, &user_prompt)
            .await?;
        parse_json_response(&content)
    }

    async fn translate_cv(
        &self,
        input: &CvTranslationInput,
        config: &ProviderRuntimeConfig,
    ) -> AppResult<RawTranslatedCv> {
        input.emit_progress(crate::ai::provider::TranslationProgressEvent {
            stage: "translating".into(),
            message: format!("Translating CV to {} with Anthropic…", input.target_language),
            detail: Some(format!("Anthropic ({})", config.model)),
            percent: 25,
            completed_sections: vec![],
        });
        let user_prompt = build_cv_translation_user_prompt(input);
        let content = self
            .invoke_messages(config, CV_TRANSLATION_SYSTEM_PROMPT, &user_prompt)
            .await?;
        parse_json_response(&content)
    }
}
