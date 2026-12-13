use std::collections::HashSet;
use std::time::Duration;

use async_trait::async_trait;
use serde::Deserialize;
use serde_json::json;

use crate::ai::json_extract::parse_json_response;
use crate::ai::local_extractive::extract_job_skills_offline;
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
    TailorCvInput, TemplateGenerationInput,
};
use crate::auth::openai_chatgpt::OpenAiChatGptOAuthProvider;
use crate::domain::cv::CvDocument;
use crate::domain::job::{JobPosting, JobSkillPriority, JobSkillRequirement};
use crate::domain::settings::{ProviderAuthMethod, ProviderMetadata};
use crate::error::{AppError, AppResult};
use crate::security::url_guard::validate_provider_base_url;

const DEFAULT_BASE_URL: &str = "https://api.openai.com/v1";
const OPENAI_RESPONSES_ENDPOINT: &str = "https://api.openai.com/v1/responses";
const REQUEST_TIMEOUT_SECS: u64 = 120;

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RawExtractedJobSkill {
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub category: String,
    #[serde(default)]
    pub priority: String,
    #[serde(default)]
    pub context: String,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RawExtractedJob {
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub company: String,
    #[serde(default)]
    pub location: String,
    #[serde(default)]
    pub employment_type: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub requirements: Vec<String>,
    #[serde(default)]
    pub responsibilities: Vec<String>,
    #[serde(default)]
    pub required_skills: Vec<RawExtractedJobSkill>,
}

fn parse_skill_priority(raw: &str) -> JobSkillPriority {
    let lower = raw.trim().to_ascii_lowercase();
    if lower.contains("pref")
        || lower.contains("nice")
        || lower.contains("bonus")
        || lower.contains("opt")
        || lower.contains("plus")
    {
        JobSkillPriority::Preferred
    } else {
        JobSkillPriority::Core
    }
}

impl RawExtractedJob {
    pub fn into_job_posting(self, input: &JobExtractionInput) -> JobPosting {
        let description = self.description.trim().to_string();
        let requirements: Vec<String> = self
            .requirements
            .into_iter()
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .collect();
        let responsibilities: Vec<String> = self
            .responsibilities
            .into_iter()
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .collect();

        let mut seen_skills = HashSet::new();
        let mut required_skills: Vec<JobSkillRequirement> = self
            .required_skills
            .into_iter()
            .filter_map(|s| {
                let name = s.name.trim().to_string();
                if name.is_empty() || name.chars().count() > 60 {
                    return None;
                }
                if !seen_skills.insert(name.to_ascii_lowercase()) {
                    return None;
                }
                let category = if s.category.trim().is_empty() {
                    "General".to_string()
                } else {
                    s.category.trim().to_string()
                };
                Some(JobSkillRequirement {
                    name,
                    category,
                    priority: parse_skill_priority(&s.priority),
                    context: s.context.trim().to_string(),
                })
            })
            .collect();

        required_skills.sort_by_key(|s| match s.priority {
            JobSkillPriority::Core => 0u8,
            JobSkillPriority::Preferred => 1u8,
        });
        required_skills.truncate(15);

        if required_skills.is_empty() {
            required_skills = extract_job_skills_offline(
                &input.raw_text,
                &requirements,
                &responsibilities,
                &description,
            );
        }

        JobPosting {
            url: input.url.clone(),
            title: if !self.title.trim().is_empty() {
                self.title.trim().to_string()
            } else if !input.page_title.trim().is_empty() {
                input.page_title.trim().to_string()
            } else {
                "Untitled Role".to_string()
            },
            company: self.company.trim().to_string(),
            location: self.location.trim().to_string(),
            employment_type: self.employment_type.trim().to_string(),
            description,
            requirements,
            responsibilities,
            required_skills,
            fetched_at: input.fetched_at.clone(),
        }
    }
}

pub struct OpenAiProvider;

impl OpenAiProvider {
    pub fn new() -> Self {
        Self
    }

    async fn invoke_with_config(
        &self,
        config: &ProviderRuntimeConfig,
        system_prompt: &str,
        user_prompt: &str,
        missing_key_hint: &str,
    ) -> AppResult<String> {
        match config.auth_method {
            ProviderAuthMethod::OAuth => {
                let access_token = config.oauth_access_token.as_deref().ok_or_else(|| {
                    AppError::AiProvider(
                        "You are not signed in with ChatGPT. Go to Settings -> AI Provider and click 'Continue with ChatGPT', or switch to API Key mode."
                            .into(),
                    )
                })?;
                invoke_responses_stream(access_token, &config.model, system_prompt, user_prompt)
                    .await
            }
            ProviderAuthMethod::ApiKey => {
                let api_key = config
                    .api_key
                    .as_deref()
                    .ok_or_else(|| AppError::AiProvider(missing_key_hint.into()))?;
                let base_url = config.base_url.as_deref().unwrap_or(DEFAULT_BASE_URL);
                invoke_chat_completions(
                    base_url,
                    Some(api_key),
                    &config.model,
                    system_prompt,
                    user_prompt,
                    true,
                )
                .await
            }
        }
    }
}

impl Default for OpenAiProvider {
    fn default() -> Self {
        Self::new()
    }
}

/// Shared OpenAI-format Chat Completions invocation used by both OpenAI (API Key) and OpenAI-Compatible providers.
pub(crate) async fn invoke_chat_completions(
    base_url: &str,
    api_key: Option<&str>,
    model: &str,
    system_prompt: &str,
    user_prompt: &str,
    use_json_response_format: bool,
) -> AppResult<String> {
    let validated = validate_provider_base_url(base_url)?;
    let endpoint = format!(
        "{}/chat/completions",
        validated.as_str().trim_end_matches('/')
    );

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(REQUEST_TIMEOUT_SECS))
        .build()
        .map_err(|e| AppError::AiProvider(format!("Failed to initialize HTTP client: {e}")))?;

    let mut body = json!({
        "model": model,
        "temperature": 0.2,
        "messages": [
            { "role": "system", "content": system_prompt },
            { "role": "user", "content": user_prompt }
        ]
    });

    if use_json_response_format {
        body["response_format"] = json!({ "type": "json_object" });
    }

    let mut req = client
        .post(&endpoint)
        .header(reqwest::header::CONTENT_TYPE, "application/json")
        .json(&body);

    if let Some(key) = api_key.filter(|k| !k.trim().is_empty()) {
        req = req.bearer_auth(key.trim());
    }

    let resp = req.send().await.map_err(|e| {
        AppError::AiProvider(format!(
            "Failed to reach AI provider at {endpoint}: {e}"
        ))
    })?;

    let status = resp.status();
    let text = resp
        .text()
        .await
        .map_err(|e| AppError::AiProvider(format!("Failed reading provider response: {e}")))?;

    if !status.is_success() {
        return Err(AppError::AiProvider(format!(
            "Provider returned HTTP {}: {}",
            status.as_u16(),
            extract_api_error_message(&text)
        )));
    }

    let parsed: serde_json::Value = serde_json::from_str(&text)
        .map_err(|e| AppError::AiProvider(format!("Invalid JSON from provider: {e}")))?;

    parsed["choices"][0]["message"]["content"]
        .as_str()
        .map(ToString::to_string)
        .ok_or_else(|| {
            AppError::AiProvider("AI provider returned an empty completion message.".into())
        })
}

/// Streams a Responses API request authenticated with a Sign in with ChatGPT OAuth access token.
///
/// Adheres strictly to OpenAI's ChatGPT Plan Usage requirements:
/// - Endpoint: `POST https://api.openai.com/v1/responses`
/// - Required flags: `store: false`, `stream: true`
/// - Uses `instructions` + `input` array (omits unsupported `temperature`, `top_p`, `max_output_tokens`, etc.)
/// - Consumes SSE events through `response.completed` and handles `response.failed` / usage-limit codes.
pub(crate) async fn invoke_responses_stream(
    access_token: &str,
    model: &str,
    system_prompt: &str,
    user_prompt: &str,
) -> AppResult<String> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(REQUEST_TIMEOUT_SECS))
        .build()
        .map_err(|e| AppError::AiProvider(format!("Failed to initialize HTTP client: {e}")))?;

    let body = json!({
        "model": model.trim(),
        "instructions": system_prompt,
        "input": [
            { "role": "user", "content": user_prompt }
        ],
        "store": false,
        "stream": true
    });

    let mut resp = client
        .post(OPENAI_RESPONSES_ENDPOINT)
        .bearer_auth(access_token.trim())
        .header(reqwest::header::CONTENT_TYPE, "application/json")
        .header(reqwest::header::ACCEPT, "text/event-stream")
        .json(&body)
        .send()
        .await
        .map_err(|e| {
            AppError::AiProvider(format!("Failed to reach OpenAI Responses API: {e}"))
        })?;

    let status = resp.status();
    if !status.is_success() {
        let text = resp.text().await.unwrap_or_default();
        return Err(AppError::AiProvider(format_responses_http_error(
            status.as_u16(),
            &text,
        )));
    }

    let mut accumulator = ResponsesSseAccumulator::default();
    let mut raw_buf = Vec::new();
    let mut line_remainder = String::new();

    while let Some(chunk) = resp.chunk().await.map_err(|e| {
        AppError::AiProvider(format!("Interrupted while streaming from OpenAI: {e}"))
    })? {
        raw_buf.extend_from_slice(&chunk);

        // Decode the longest valid UTF-8 prefix so multi-byte characters split across chunks stay intact.
        let valid_len = match std::str::from_utf8(&raw_buf) {
            Ok(_) => raw_buf.len(),
            Err(err) => err.valid_up_to(),
        };
        if valid_len == 0 {
            continue;
        }

        let text_chunk = std::str::from_utf8(&raw_buf[..valid_len]).unwrap_or("");
        line_remainder.push_str(text_chunk);
        raw_buf.drain(..valid_len);

        while let Some(newline_pos) = line_remainder.find('\n') {
            let line = line_remainder[..newline_pos].trim_end_matches('\r').to_string();
            line_remainder.drain(..=newline_pos);
            accumulator.push_line(&line)?;
        }
    }

    if !raw_buf.is_empty() {
        line_remainder.push_str(&String::from_utf8_lossy(&raw_buf));
    }
    if !line_remainder.is_empty() {
        for line in line_remainder.lines() {
            accumulator.push_line(line.trim_end_matches('\r'))?;
        }
    }
    accumulator.finish()
}

#[derive(Default)]
struct ResponsesSseAccumulator {
    event_data_lines: Vec<String>,
    output_text: String,
    completed: bool,
}

impl ResponsesSseAccumulator {
    fn push_line(&mut self, line: &str) -> AppResult<()> {
        if line.is_empty() {
            return self.flush_event();
        }
        if let Some(data) = line.strip_prefix("data:") {
            self.event_data_lines.push(data.trim_start().to_string());
        }
        Ok(())
    }

    fn flush_event(&mut self) -> AppResult<()> {
        if self.event_data_lines.is_empty() {
            return Ok(());
        }
        let payload = self.event_data_lines.join("\n");
        self.event_data_lines.clear();

        let trimmed = payload.trim();
        if trimmed.is_empty() || trimmed == "[DONE]" {
            return Ok(());
        }

        let event: serde_json::Value = serde_json::from_str(trimmed).map_err(|e| {
            AppError::AiProvider(format!("Malformed SSE event from OpenAI Responses API: {e}"))
        })?;

        let event_type = event.get("type").and_then(|v| v.as_str()).unwrap_or("");
        match event_type {
            "response.output_text.delta" => {
                if let Some(delta) = event.get("delta").and_then(|v| v.as_str()) {
                    self.output_text.push_str(delta);
                }
            }
            "response.completed" => {
                // If output_text wasn't streamed incrementally, fall back to final response output text.
                if self.output_text.trim().is_empty() {
                    if let Some(fallback) = extract_completed_output_text(&event) {
                        self.output_text = fallback;
                    }
                }
                self.completed = true;
            }
            "response.failed" => {
                let code = event["response"]["error"]["code"].as_str();
                let message = event["response"]["error"]["message"].as_str();
                return Err(AppError::AiProvider(map_chatgpt_plan_error_code(
                    code,
                    message,
                    None,
                )));
            }
            "response.incomplete" => {
                let reason = event["response"]["incomplete_details"]["reason"]
                    .as_str()
                    .unwrap_or("unknown");
                return Err(AppError::AiProvider(format!(
                    "OpenAI response stopped before completion ({reason}). Please try again."
                )));
            }
            "error" => {
                let code = event["code"]
                    .as_str()
                    .or_else(|| event["error"]["code"].as_str());
                let message = event["message"]
                    .as_str()
                    .or_else(|| event["error"]["message"].as_str());
                return Err(AppError::AiProvider(map_chatgpt_plan_error_code(
                    code,
                    message,
                    None,
                )));
            }
            _ => {}
        }

        Ok(())
    }

    fn finish(mut self) -> AppResult<String> {
        self.flush_event()?;
        if !self.completed {
            return Err(AppError::AiProvider(
                "OpenAI stream ended before response.completed. Please try again.".into(),
            ));
        }
        if self.output_text.trim().is_empty() {
            return Err(AppError::AiProvider(
                "OpenAI returned an empty completion response.".into(),
            ));
        }
        Ok(self.output_text)
    }
}

fn extract_completed_output_text(event: &serde_json::Value) -> Option<String> {
    let outputs = event.get("response")?.get("output")?.as_array()?;
    let mut collected = String::new();
    for item in outputs {
        if let Some(contents) = item.get("content").and_then(|c| c.as_array()) {
            for part in contents {
                if part.get("type").and_then(|t| t.as_str()) == Some("output_text") {
                    if let Some(text) = part.get("text").and_then(|t| t.as_str()) {
                        collected.push_str(text);
                    }
                }
            }
        }
    }
    if collected.trim().is_empty() {
        None
    } else {
        Some(collected)
    }
}

fn format_responses_http_error(status: u16, body: &str) -> String {
    if let Ok(val) = serde_json::from_str::<serde_json::Value>(body) {
        let code = val
            .get("error")
            .and_then(|e| e.get("code"))
            .and_then(|c| c.as_str());
        let message = val
            .get("error")
            .and_then(|e| e.get("message"))
            .and_then(|m| m.as_str())
            .or_else(|| val.get("detail").and_then(|d| d.as_str()));

        if code.is_some() {
            return map_chatgpt_plan_error_code(code, message, Some(status));
        }
        if let Some(detail) = message {
            return match status {
                401 => format!(
                    "ChatGPT authorization was not accepted (HTTP 401): {detail}. Try signing in again in Settings -> AI Provider."
                ),
                403 => format!("ChatGPT plan access was denied (HTTP 403): {detail}"),
                429 => format!(
                    "ChatGPT usage limit reached (HTTP 429): {detail}. Review your plan or Paperpuff limit in ChatGPT Settings -> Usage."
                ),
                503 => format!(
                    "ChatGPT plan routing is temporarily unavailable (HTTP 503): {detail}. Please try again shortly."
                ),
                _ => format!("OpenAI returned HTTP {status}: {detail}"),
            };
        }
    }

    format!(
        "OpenAI returned HTTP {status}: {}",
        extract_api_error_message(body)
    )
}

pub(crate) fn map_chatgpt_plan_error_code(
    code: Option<&str>,
    message: Option<&str>,
    http_status: Option<u16>,
) -> String {
    let fallback = message
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("Unexpected OpenAI error.");

    match code.unwrap_or("") {
        "subscription_sharing_usage_limit_exceeded" => {
            "ChatGPT plan usage limit reached. Review your plan or Paperpuff app limit in ChatGPT Settings -> Usage, or switch to an API key in Settings.".to_string()
        }
        "subscription_sharing_user_not_eligible" => {
            "This ChatGPT account or workspace is not eligible for ChatGPT plan usage (an eligible ChatGPT Plus or Pro plan is required). You can switch to API Key mode or Built-in Offline Matcher in Settings.".to_string()
        }
        "subscription_sharing_unsupported_capability" => {
            format!(
                "The selected model or request parameter is not supported with ChatGPT plan usage ({fallback}). Try picking another model from your ChatGPT catalog in Settings."
            )
        }
        "subscription_sharing_invalid_user" => {
            "Your ChatGPT session could not be validated. Please sign out and sign in with ChatGPT again in Settings -> AI Provider.".to_string()
        }
        "chatpass_v2_scope_not_authorized" | "chatpass_v2_invalid_authorization_context" => {
            "ChatGPT plan usage permission is missing for this session. Re-authorize ChatGPT in Settings -> AI Provider.".to_string()
        }
        "subscription_sharing_usage_unavailable" | "subscription_sharing_user_unavailable" => {
            "OpenAI could not check ChatGPT plan availability right now. Your sign-in is preserved - please try again in a moment.".to_string()
        }
        other if !other.is_empty() => {
            if let Some(status) = http_status {
                format!("OpenAI returned HTTP {status} ({other}): {fallback}")
            } else {
                format!("OpenAI request failed ({other}): {fallback}")
            }
        }
        _ => {
            if let Some(status) = http_status {
                format!("OpenAI returned HTTP {status}: {fallback}")
            } else {
                format!("OpenAI request failed: {fallback}")
            }
        }
    }
}

pub(crate) fn extract_api_error_message(body: &str) -> String {
    if let Ok(val) = serde_json::from_str::<serde_json::Value>(body) {
        if let Some(msg) = val
            .get("error")
            .and_then(|e| e.get("message").or(Some(e)))
            .and_then(|m| m.as_str())
        {
            return msg.to_string();
        }
        if let Some(detail) = val.get("detail").and_then(|d| d.as_str()) {
            return detail.to_string();
        }
    }
    body.chars().take(240).collect()
}

#[async_trait]
impl AiProvider for OpenAiProvider {
    fn id(&self) -> &'static str {
        "openai"
    }

    fn metadata(&self) -> ProviderMetadata {
        ProviderMetadata {
            id: self.id().to_string(),
            name: "OpenAI (ChatGPT)".to_string(),
            description: "Sign in with your ChatGPT Plus/Pro plan or connect with an OpenAI API key.".to_string(),
            default_model: "gpt-4o-mini".to_string(),
            suggested_models: vec![
                "gpt-4o-mini".to_string(),
                "gpt-4o".to_string(),
                "gpt-4.1-mini".to_string(),
                "gpt-4.1".to_string(),
            ],
            requires_api_key: true,
            supports_custom_base_url: true,
            default_base_url: Some(DEFAULT_BASE_URL.to_string()),
            is_offline: false,
            oauth: Some(OpenAiChatGptOAuthProvider::static_descriptor()),
        }
    }

    async fn extract_job(
        &self,
        input: &JobExtractionInput,
        config: &ProviderRuntimeConfig,
    ) -> AppResult<JobPosting> {
        let user_prompt = build_job_extraction_user_prompt(input);
        let content = self
            .invoke_with_config(
                config,
                JOB_EXTRACTION_SYSTEM_PROMPT,
                &user_prompt,
                "OpenAI is not configured yet. Sign in with ChatGPT or add an API key in Settings -> AI Provider.",
            )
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
            .invoke_with_config(
                config,
                PROFILE_EXTRACTION_SYSTEM_PROMPT,
                &user_prompt,
                "OpenAI is not configured yet. Sign in with ChatGPT, add an API key in Settings -> AI Provider, or switch to the Built-in Offline Matcher.",
            )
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
            .invoke_with_config(
                config,
                CV_TAILORING_SYSTEM_PROMPT,
                &user_prompt,
                "OpenAI is not configured yet. Sign in with ChatGPT or add an API key in Settings -> AI Provider.",
            )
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
            .invoke_with_config(
                config,
                TEMPLATE_GENERATION_SYSTEM_PROMPT,
                &user_prompt,
                "OpenAI is not configured yet. Sign in with ChatGPT, add an API key in Settings -> AI Provider, or switch to the Built-in Offline Matcher.",
            )
            .await?;

        parse_json_response(&content)
    }

    async fn translate_cv(
        &self,
        input: &CvTranslationInput,
        config: &ProviderRuntimeConfig,
    ) -> AppResult<CvDocument> {
        let user_prompt = build_cv_translation_user_prompt(input);
        let content = self
            .invoke_with_config(
                config,
                CV_TRANSLATION_SYSTEM_PROMPT,
                &user_prompt,
                "OpenAI is not configured yet. Sign in with ChatGPT or add an API key in Settings -> AI Provider.",
            )
            .await?;

        parse_json_response(&content)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_responses_sse_stream_through_completed() {
        let stream = [
            "event: response.output_text.delta",
            r#"data: {"type":"response.output_text.delta","delta":"{\"title\":"}"#,
            "",
            "event: response.output_text.delta",
            r#"data: {"type":"response.output_text.delta","delta":"\"Engineer\"}"}"#,
            "",
            "event: response.completed",
            r#"data: {"type":"response.completed","response":{"id":"resp_123"}}"#,
            "",
        ];

        let mut acc = ResponsesSseAccumulator::default();
        for line in stream {
            acc.push_line(line).unwrap();
        }
        let text = acc.finish().unwrap();
        assert_eq!(text, r#"{"title":"Engineer"}"#);
    }

    #[test]
    fn rejects_stream_ending_without_response_completed() {
        let mut acc = ResponsesSseAccumulator::default();
        acc.push_line(r#"data: {"type":"response.output_text.delta","delta":"partial"}"#)
            .unwrap();
        acc.push_line("").unwrap();
        let err = acc.finish().unwrap_err();
        assert!(err.to_string().contains("response.completed"));
    }

    #[test]
    fn surfaces_usage_limit_error_from_response_failed_event() {
        let mut acc = ResponsesSseAccumulator::default();
        acc.push_line(
            r#"data: {"type":"response.failed","response":{"error":{"code":"subscription_sharing_usage_limit_exceeded","message":"Limit exceeded"}}}"#,
        )
        .unwrap();
        let err = acc.push_line("").unwrap_err();
        assert!(err.to_string().contains("ChatGPT Settings -> Usage"));
    }

    #[test]
    fn raw_extracted_job_deduplicates_sorts_and_falls_back_for_required_skills() {
        let input = JobExtractionInput {
            url: "https://example.com/jobs/1".into(),
            page_title: "Full-Stack Engineer".into(),
            raw_text: "Requirements:\n- Build services in Rust and Kubernetes.\nNice to have:\n- Redis caching.".into(),
            fetched_at: "2026-12-07T00:00:00Z".into(),
        };

        let raw_with_skills = RawExtractedJob {
            title: "Full-Stack Engineer".into(),
            company: "Acme".into(),
            required_skills: vec![
                RawExtractedJobSkill {
                    name: "Redis".into(),
                    category: "Tools & Infrastructure".into(),
                    priority: "preferred".into(),
                    context: "Redis caching.".into(),
                },
                RawExtractedJobSkill {
                    name: "Rust".into(),
                    category: "Languages".into(),
                    priority: "core".into(),
                    context: "Build services in Rust.".into(),
                },
                RawExtractedJobSkill {
                    name: "rust".into(),
                    category: "Languages".into(),
                    priority: "core".into(),
                    context: "Duplicate".into(),
                },
            ],
            ..Default::default()
        };

        let posting = raw_with_skills.into_job_posting(&input);
        assert_eq!(posting.required_skills.len(), 2);
        assert_eq!(posting.required_skills[0].name, "Rust");
        assert_eq!(posting.required_skills[0].priority, JobSkillPriority::Core);
        assert_eq!(posting.required_skills[1].name, "Redis");
        assert_eq!(posting.required_skills[1].priority, JobSkillPriority::Preferred);

        // When an LLM omits requiredSkills, offline fallback extracts them from raw_text.
        let raw_without_skills = RawExtractedJob {
            title: "Full-Stack Engineer".into(),
            company: "Acme".into(),
            ..Default::default()
        };
        let fallback_posting = raw_without_skills.into_job_posting(&input);
        let fallback_names: Vec<&str> = fallback_posting
            .required_skills
            .iter()
            .map(|s| s.name.as_str())
            .collect();
        assert!(fallback_names.contains(&"Rust"));
        assert!(fallback_names.contains(&"Kubernetes"));
        assert!(fallback_names.contains(&"Redis"));
    }
}
