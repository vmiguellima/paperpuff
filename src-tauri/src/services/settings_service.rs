use crate::ai::provider::ProviderRuntimeConfig;
use crate::domain::settings::{ApiKeyStatus, AppSettings, ProviderMetadata, SecurityStatus};
use crate::error::{AppError, AppResult};
use crate::security::secrets::provider_api_key_slot;
use crate::security::url_guard::validate_provider_base_url;
use crate::services::AppServices;

pub fn get_settings(services: &AppServices) -> AppResult<AppSettings> {
    services.storage.get_settings()
}

pub fn save_settings(services: &AppServices, settings: AppSettings) -> AppResult<AppSettings> {
    // Validate selected provider exists in registry.
    services.providers.get(&settings.active_provider_id)?;

    // Validate custom base URLs if provided.
    for cfg in settings.provider_configs.values() {
        if let Some(url) = cfg.base_url.as_deref().filter(|u| !u.trim().is_empty()) {
            validate_provider_base_url(url)?;
        }
    }

    services.storage.save_settings(&settings)?;
    Ok(settings)
}

pub fn list_providers(services: &AppServices) -> Vec<ProviderMetadata> {
    services.providers.list_metadata()
}

/// Saves an API key strictly inside the OS secure credential store.
pub fn set_provider_api_key(
    services: &AppServices,
    provider_id: &str,
    api_key: &str,
) -> AppResult<ApiKeyStatus> {
    services.providers.get(provider_id)?;
    let trimmed = api_key.trim();
    if trimmed.is_empty() {
        return Err(AppError::Validation("API key cannot be empty.".into()));
    }

    let slot = provider_api_key_slot(provider_id);
    services.secrets.set_secret(&slot, trimmed)?;

    Ok(ApiKeyStatus {
        provider_id: provider_id.to_string(),
        configured: true,
        storage_backend: services.secrets.backend_name().to_string(),
    })
}

/// Removes an API key from the OS secure credential store.
pub fn delete_provider_api_key(
    services: &AppServices,
    provider_id: &str,
) -> AppResult<ApiKeyStatus> {
    services.providers.get(provider_id)?;
    let slot = provider_api_key_slot(provider_id);
    services.secrets.delete_secret(&slot)?;

    Ok(ApiKeyStatus {
        provider_id: provider_id.to_string(),
        configured: false,
        storage_backend: services.secrets.backend_name().to_string(),
    })
}

/// Returns non-sensitive key presence status for all registered providers (never exposes secrets).
pub fn list_api_key_statuses(services: &AppServices) -> Vec<ApiKeyStatus> {
    let backend = services.secrets.backend_name().to_string();
    services
        .providers
        .list_metadata()
        .into_iter()
        .map(|meta| {
            let configured = if meta.is_offline {
                false
            } else {
                let slot = provider_api_key_slot(&meta.id);
                services
                    .secrets
                    .get_secret(&slot)
                    .ok()
                    .flatten()
                    .is_some_and(|s| !s.trim().is_empty())
            };
            ApiKeyStatus {
                provider_id: meta.id,
                configured,
                storage_backend: backend.clone(),
            }
        })
        .collect()
}

/// Builds a runtime provider config by combining non-secret settings with either
/// the OS-stored API key or a live/auto-refreshed OAuth access token.
pub async fn resolve_provider_runtime_config(
    services: &AppServices,
    provider_id: &str,
    settings: &AppSettings,
) -> AppResult<ProviderRuntimeConfig> {
    let provider = services.providers.get(provider_id)?;
    let meta = provider.metadata();

    let saved = settings.provider_configs.get(provider_id);
    let model = saved
        .map(|c| c.model.trim().to_string())
        .filter(|m| !m.is_empty())
        .unwrap_or(meta.default_model);

    let base_url = saved
        .and_then(|c| c.base_url.clone())
        .filter(|u| !u.trim().is_empty())
        .or(meta.default_base_url);

    let auth_method = if meta.oauth.is_some() {
        saved.map(|c| c.auth_method).unwrap_or_default()
    } else {
        crate::domain::settings::ProviderAuthMethod::ApiKey
    };

    let (api_key, oauth_access_token) = if meta.is_offline {
        (None, None)
    } else {
        match auth_method {
            crate::domain::settings::ProviderAuthMethod::OAuth => {
                let token =
                    crate::services::oauth_service::resolve_valid_oauth_access_token(services, provider_id)
                        .await?;
                (None, Some(token))
            }
            crate::domain::settings::ProviderAuthMethod::ApiKey => {
                let slot = provider_api_key_slot(provider_id);
                (services.secrets.get_secret(&slot).ok().flatten(), None)
            }
        }
    };

    Ok(ProviderRuntimeConfig {
        model,
        base_url,
        api_key,
        auth_method,
        oauth_access_token,
    })
}

pub fn get_security_status(services: &AppServices) -> SecurityStatus {
    let available = services.secrets.is_available();
    let encrypted = services.storage.is_encrypted_at_rest();
    let backend = services.secrets.backend_name().to_string();
    let note = if available && encrypted {
        format!(
            "API keys, OAuth tokens, and the local encryption key are protected by {backend}. Profile and application records are encrypted at rest with AES-256-GCM."
        )
    } else if available {
        format!(
            "API keys and OAuth tokens are protected by {backend}. Restart the app if you want to initialize at-rest database encryption."
        )
    } else {
        format!(
            "{backend} is currently unavailable or locked. Unlock your system keyring to save API keys, sign in with OAuth, and enable encrypted at-rest storage."
        )
    };

    SecurityStatus {
        credential_store_name: backend,
        credential_store_available: available,
        data_encrypted_at_rest: encrypted,
        storage_path: services.storage.storage_location(),
        note,
    }
}
