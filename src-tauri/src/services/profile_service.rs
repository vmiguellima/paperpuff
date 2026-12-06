use chrono::Utc;
use serde::{Deserialize, Serialize};

use crate::ai::provider::ProfileExtractionInput;
use crate::domain::profile::UserProfile;
use crate::error::{AppError, AppResult};
use crate::parser::cv_file::{extract_text_from_cv_bytes, read_cv_file_from_path, ParsedCvFile};
use crate::services::settings_service::resolve_provider_runtime_config;
use crate::services::AppServices;

/// Structured profile prefill result returned for interactive user review before saving.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExtractedProfilePreview {
    pub profile: UserProfile,
    pub provider_used: String,
    pub warnings: Vec<String>,
}

pub fn get_profile(services: &AppServices) -> AppResult<UserProfile> {
    services.storage.get_profile()
}

pub fn save_profile(services: &AppServices, mut profile: UserProfile) -> AppResult<UserProfile> {
    profile.sanitize();
    profile.validate()?;
    profile.updated_at = Utc::now().to_rfc3339();
    services.storage.save_profile(&profile)?;
    Ok(profile)
}

pub fn parse_cv_file_path(path: &str) -> AppResult<ParsedCvFile> {
    read_cv_file_from_path(path)
}

pub fn parse_cv_file_bytes(file_name: &str, bytes: &[u8]) -> AppResult<ParsedCvFile> {
    extract_text_from_cv_bytes(file_name, bytes)
}

pub async fn extract_profile_from_text(
    services: &AppServices,
    raw_text: String,
    file_name: Option<String>,
    provider_id_override: Option<String>,
) -> AppResult<ExtractedProfilePreview> {
    let trimmed = raw_text.trim();
    if trimmed.len() < 20 {
        return Err(AppError::Validation(
            "Please paste your CV text or upload a readable CV file first.".into(),
        ));
    }

    let settings = services.storage.get_settings()?;
    let provider_id = provider_id_override
        .filter(|id| !id.trim().is_empty())
        .unwrap_or_else(|| settings.active_provider_id.clone());

    let provider = services.providers.get(&provider_id)?;
    let runtime_cfg = resolve_provider_runtime_config(services, &provider_id, &settings).await?;

    let raw = provider
        .extract_profile(
            &ProfileExtractionInput {
                raw_text: trimmed.to_string(),
                file_name,
            },
            &runtime_cfg,
        )
        .await?;

    let profile = raw.into_user_profile();
    let mut warnings = Vec::new();

    if profile.contact.full_name.is_empty() && profile.contact.email.is_empty() {
        warnings.push("Contact details were not clearly detected - double-check your Contact tab after importing.".into());
    }
    if !profile.has_tailorable_content() {
        warnings.push("Few structured sections were detected. If this CV uses a complex layout, try an AI provider in Settings or review manually.".into());
    }

    Ok(ExtractedProfilePreview {
        profile,
        provider_used: format!("{} ({})", provider.metadata().name, runtime_cfg.model),
        warnings,
    })
}
