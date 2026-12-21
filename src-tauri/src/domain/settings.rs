use std::collections::HashMap;

use serde::{Deserialize, Serialize};

use crate::domain::cv::DEFAULT_LAYOUT_ID;

/// Authentication mode selected for a provider that supports multiple auth strategies.
#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum ProviderAuthMethod {
    #[default]
    ApiKey,
    #[serde(rename = "oauth", alias = "oAuth")]
    OAuth,
}

/// Non-secret per-provider configuration persisted in local settings.
/// API keys and OAuth tokens are NEVER stored here; they live exclusively in the OS secure credential store.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ProviderConfig {
    pub model: String,
    pub base_url: Option<String>,
    #[serde(default)]
    pub auth_method: ProviderAuthMethod,
}

fn default_auto_check_updates() -> bool {
    true
}

/// Persistent non-secret application settings.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub active_provider_id: String,
    pub default_layout_id: String,
    pub page_size: PageSize,
    pub provider_configs: HashMap<String, ProviderConfig>,
    #[serde(default = "default_auto_check_updates")]
    pub auto_check_updates: bool,
    #[serde(default)]
    pub skipped_update_version: Option<String>,
}

#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum PageSize {
    #[default]
    A4,
    Letter,
}

impl Default for AppSettings {
    fn default() -> Self {
        let mut provider_configs = HashMap::new();
        provider_configs.insert(
            "openai".to_string(),
            ProviderConfig {
                model: "gpt-4o-mini".to_string(),
                base_url: Some("https://api.openai.com/v1".to_string()),
                auth_method: ProviderAuthMethod::OAuth,
            },
        );
        provider_configs.insert(
            "anthropic".to_string(),
            ProviderConfig {
                model: "claude-sonnet-4-20250514".to_string(),
                base_url: Some("https://api.anthropic.com".to_string()),
                auth_method: ProviderAuthMethod::ApiKey,
            },
        );
        provider_configs.insert(
            "gemini".to_string(),
            ProviderConfig {
                model: "gemini-2.5-flash".to_string(),
                base_url: Some("https://generativelanguage.googleapis.com".to_string()),
                auth_method: ProviderAuthMethod::ApiKey,
            },
        );
        provider_configs.insert(
            "openai-compatible".to_string(),
            ProviderConfig {
                model: "llama3.1".to_string(),
                base_url: Some("http://localhost:11434/v1".to_string()),
                auth_method: ProviderAuthMethod::ApiKey,
            },
        );
        provider_configs.insert(
            "local-extractive".to_string(),
            ProviderConfig {
                model: "extractive-v1".to_string(),
                base_url: None,
                auth_method: ProviderAuthMethod::ApiKey,
            },
        );

        Self {
            active_provider_id: "openai".to_string(),
            default_layout_id: DEFAULT_LAYOUT_ID.to_string(),
            page_size: PageSize::A4,
            provider_configs,
            auto_check_updates: true,
            skipped_update_version: None,
        }
    }
}

/// Static OAuth UX descriptor attached to any `AiProvider` that has a matching `OAuthProvider`.
/// Enables the UI to render sign-in flows generically for ChatGPT now and Claude/Gemini later.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct OAuthProviderDescriptor {
    pub brand_id: String,
    pub auth_method_label: String,
    pub sign_in_button_label: String,
    pub connected_badge_label: String,
    pub description: String,
    pub manage_usage_url: Option<String>,
}

/// Static descriptor exposed to the UI so providers can be listed and configured dynamically.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ProviderMetadata {
    pub id: String,
    pub name: String,
    pub description: String,
    pub default_model: String,
    pub suggested_models: Vec<String>,
    pub requires_api_key: bool,
    pub supports_custom_base_url: bool,
    pub default_base_url: Option<String>,
    pub is_offline: bool,
    pub oauth: Option<OAuthProviderDescriptor>,
}

/// Non-sensitive status of an API key stored in the OS credential store.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ApiKeyStatus {
    pub provider_id: String,
    pub configured: bool,
    pub storage_backend: String,
}

/// Non-sensitive OAuth account connection status exposed to the UI (never includes tokens).
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct OAuthAccountStatus {
    pub provider_id: String,
    pub supported: bool,
    pub connected: bool,
    pub account_label: Option<String>,
    pub plan_usage_enabled: bool,
    pub needs_reauth: bool,
    pub manage_usage_url: Option<String>,
    pub storage_backend: String,
}

/// Live model option returned by an OAuth-authenticated provider catalog.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct OAuthModelOption {
    pub id: String,
    pub display_name: String,
}

/// Result returned to the UI after completing an OAuth sign-in flow.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct OAuthSignInResult {
    pub status: OAuthAccountStatus,
    pub models: Vec<OAuthModelOption>,
    pub settings: AppSettings,
}

/// Result returned to the UI after signing out of an OAuth provider.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct OAuthSignOutResult {
    pub status: OAuthAccountStatus,
    pub remote_revocation_confirmed: bool,
    pub message: String,
}

/// Diagnostic view of local data security & OS credential store health.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct SecurityStatus {
    pub credential_store_name: String,
    pub credential_store_available: bool,
    pub data_encrypted_at_rest: bool,
    pub storage_path: String,
    pub note: String,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn provider_auth_method_serializes_as_oauth_and_accepts_legacy_alias() {
        assert_eq!(
            serde_json::to_string(&ProviderAuthMethod::OAuth).unwrap(),
            "\"oauth\""
        );
        assert_eq!(
            serde_json::to_string(&ProviderAuthMethod::ApiKey).unwrap(),
            "\"apiKey\""
        );
        assert_eq!(
            serde_json::from_str::<ProviderAuthMethod>("\"oauth\"").unwrap(),
            ProviderAuthMethod::OAuth
        );
        assert_eq!(
            serde_json::from_str::<ProviderAuthMethod>("\"oAuth\"").unwrap(),
            ProviderAuthMethod::OAuth
        );
    }

    #[test]
    fn legacy_settings_json_defaults_auto_check_updates_to_true() {
        let legacy_json = r#"{
            "activeProviderId": "openai",
            "defaultLayoutId": "classic-editorial",
            "pageSize": "a4",
            "providerConfigs": {}
        }"#;
        let parsed: AppSettings = serde_json::from_str(legacy_json).unwrap();
        assert!(parsed.auto_check_updates);
        assert!(parsed.skipped_update_version.is_none());
    }
}
