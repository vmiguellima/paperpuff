use uuid::Uuid;

use crate::auth::loopback::LoopbackCallbackServer;
use crate::auth::pkce::PkceBundle;
use crate::auth::provider::{OAuthRefreshOutcome, OAuthStartContext};
use crate::auth::session::{OAuthClientRegistration, OAuthSecretSession};
use crate::domain::settings::{
    OAuthAccountStatus, OAuthModelOption, OAuthSignInResult, OAuthSignOutResult,
    ProviderAuthMethod, ProviderConfig,
};
use crate::error::{AppError, AppResult};
use crate::security::secrets::{
    provider_oauth_registration_slot, provider_oauth_session_slot, OAUTH_HOST_ID_SLOT,
};
use crate::services::AppServices;

const ACCESS_TOKEN_REFRESH_LEEWAY_SECS: i64 = 300;

fn ensure_host_id(services: &AppServices) -> AppResult<String> {
    if let Some(existing) = services.secrets.get_secret(OAUTH_HOST_ID_SLOT)? {
        let trimmed = existing.trim();
        if !trimmed.is_empty() {
            return Ok(trimmed.to_string());
        }
    }
    let generated = format!("urn:uuid:{}", Uuid::new_v4());
    services.secrets.set_secret(OAUTH_HOST_ID_SLOT, &generated)?;
    Ok(generated)
}

fn load_session(services: &AppServices, provider_id: &str) -> AppResult<Option<OAuthSecretSession>> {
    let slot = provider_oauth_session_slot(provider_id);
    let Some(raw) = services.secrets.get_secret(&slot)? else {
        return Ok(None);
    };
    let parsed = serde_json::from_str::<OAuthSecretSession>(&raw).map_err(|e| {
        AppError::Security(format!(
            "Saved OAuth session for '{provider_id}' could not be decoded: {e}"
        ))
    })?;
    Ok(Some(parsed))
}

fn save_session(
    services: &AppServices,
    provider_id: &str,
    session: &OAuthSecretSession,
) -> AppResult<()> {
    let slot = provider_oauth_session_slot(provider_id);
    let serialized = serde_json::to_string(session)
        .map_err(|e| AppError::Security(format!("Failed to serialize OAuth session: {e}")))?;
    services.secrets.set_secret(&slot, &serialized)
}

fn delete_session(services: &AppServices, provider_id: &str) -> AppResult<()> {
    let slot = provider_oauth_session_slot(provider_id);
    services.secrets.delete_secret(&slot)
}

fn load_registration(
    services: &AppServices,
    provider_id: &str,
) -> Option<OAuthClientRegistration> {
    let slot = provider_oauth_registration_slot(provider_id);
    services
        .secrets
        .get_secret(&slot)
        .ok()
        .flatten()
        .and_then(|raw| serde_json::from_str::<OAuthClientRegistration>(&raw).ok())
}

fn save_registration(
    services: &AppServices,
    provider_id: &str,
    reg: &OAuthClientRegistration,
) -> AppResult<()> {
    let slot = provider_oauth_registration_slot(provider_id);
    let serialized = serde_json::to_string(reg)
        .map_err(|e| AppError::Security(format!("Failed to serialize OAuth registration: {e}")))?;
    services.secrets.set_secret(&slot, &serialized)
}

fn disconnected_status(
    provider_id: &str,
    manage_usage_url: Option<String>,
    registration: Option<&OAuthClientRegistration>,
    storage_backend: &str,
) -> OAuthAccountStatus {
    OAuthAccountStatus {
        provider_id: provider_id.to_string(),
        supported: true,
        connected: false,
        account_label: registration.and_then(|r| r.email.clone()),
        plan_usage_enabled: false,
        needs_reauth: registration.is_some_and(|r| r.needs_reauth),
        manage_usage_url,
        storage_backend: storage_backend.to_string(),
    }
}

/// Returns non-secret OAuth connection status for every OAuth-capable provider.
pub fn list_oauth_statuses(services: &AppServices) -> Vec<OAuthAccountStatus> {
    let backend = services.secrets.backend_name();
    services
        .oauth_providers
        .list()
        .into_iter()
        .map(|provider| {
            let pid = provider.provider_id();
            let desc = provider.descriptor();
            match load_session(services, pid).ok().flatten() {
                Some(session) => session.to_public_status(&desc, backend),
                None => {
                    let reg = load_registration(services, pid);
                    disconnected_status(pid, desc.manage_usage_url, reg.as_ref(), backend)
                }
            }
        })
        .collect()
}

/// Starts an interactive browser OAuth 2.0 + PKCE sign-in flow via a temporary local `127.0.0.1` listener.
pub async fn start_oauth_sign_in(
    services: &AppServices,
    provider_id: &str,
    force_consent: bool,
) -> AppResult<OAuthSignInResult> {
    let oauth_provider = services.oauth_providers.get(provider_id)?;
    let ai_provider = services.providers.get(provider_id)?;
    let descriptor = oauth_provider.descriptor();

    // Ensure OS credential store is writable before launching the browser.
    let host_id = ensure_host_id(services)?;
    let existing_registration = load_registration(services, provider_id);
    let retained_id_token = load_session(services, provider_id)
        .ok()
        .flatten()
        .and_then(|s| s.id_token);

    let loopback = LoopbackCallbackServer::bind(oauth_provider.callback_path()).await?;
    let pkce = PkceBundle::generate();

    let start_ctx = OAuthStartContext {
        redirect_uri: loopback.redirect_uri(),
        host_id,
        code_verifier: pkce.code_verifier,
        code_challenge: pkce.code_challenge,
        state: pkce.state,
        nonce: pkce.nonce,
        existing_registration,
        retained_id_token,
        force_consent,
    };

    let authorize_url = oauth_provider.build_authorize_url(&start_ctx)?;
    if !authorize_url.starts_with("https://") {
        return Err(AppError::Security(
            "OAuth authorization endpoint must use HTTPS.".into(),
        ));
    }

    let cancel_rx = services
        .oauth_providers
        .register_pending_sign_in(provider_id)
        .await;

    // Never log `authorize_url` because reauthorization URLs may contain `id_token_hint`.
    if let Err(err) = open::that_detached(&authorize_url) {
        services
            .oauth_providers
            .clear_pending_sign_in(provider_id)
            .await;
        return Err(AppError::Internal(format!(
            "Could not launch your system browser for sign-in: {err}"
        )));
    }

    let callback_result = loopback.wait_for_callback(cancel_rx).await;
    services
        .oauth_providers
        .clear_pending_sign_in(provider_id)
        .await;

    let callback = callback_result?;
    let outcome = oauth_provider
        .exchange_callback(&start_ctx, &callback)
        .await?;

    save_session(services, provider_id, &outcome.session)?;
    save_registration(services, provider_id, &outcome.registration)?;

    let models = if outcome.session.plan_usage_enabled {
        oauth_provider
            .list_models(&outcome.session.access_token)
            .await
            .unwrap_or_default()
    } else {
        Vec::new()
    };

    let mut settings = services.storage.get_settings()?;
    if outcome.session.plan_usage_enabled {
        let meta = ai_provider.metadata();
        settings.active_provider_id = provider_id.to_string();
        let entry = settings
            .provider_configs
            .entry(provider_id.to_string())
            .or_insert_with(|| ProviderConfig {
                model: meta.default_model.clone(),
                base_url: meta.default_base_url.clone(),
                auth_method: ProviderAuthMethod::OAuth,
            });
        entry.auth_method = ProviderAuthMethod::OAuth;
        if !models.is_empty() && !models.iter().any(|m| m.id == entry.model) {
            entry.model = models[0].id.clone();
        }
        services.storage.save_settings(&settings)?;
    }

    let status = outcome
        .session
        .to_public_status(&descriptor, services.secrets.backend_name());

    Ok(OAuthSignInResult {
        status,
        models,
        settings,
    })
}

/// Cancels any active browser OAuth sign-in wait for the given provider.
pub async fn cancel_oauth_sign_in(services: &AppServices, provider_id: &str) -> AppResult<()> {
    services.oauth_providers.get(provider_id)?;
    services
        .oauth_providers
        .cancel_pending_sign_in(provider_id)
        .await;
    Ok(())
}

/// Signs out by revoking the renewable session remotely and clearing local tokens from OS keyring.
/// Retains the non-token dynamic client registration so future sign-ins reuse the issued `client_id`.
pub async fn sign_out_oauth(
    services: &AppServices,
    provider_id: &str,
) -> AppResult<OAuthSignOutResult> {
    let oauth_provider = services.oauth_providers.get(provider_id)?;
    let descriptor = oauth_provider.descriptor();
    let session = load_session(services, provider_id)?;

    let remote_revocation_confirmed = match session.as_ref() {
        Some(active) => oauth_provider.revoke_session(active).await,
        None => true,
    };

    delete_session(services, provider_id)?;

    let reg = if let Some(mut reg) = load_registration(services, provider_id) {
        if reg.needs_reauth {
            reg.needs_reauth = false;
            let _ = save_registration(services, provider_id, &reg);
        }
        Some(reg)
    } else {
        None
    };
    let status = disconnected_status(
        provider_id,
        descriptor.manage_usage_url,
        reg.as_ref(),
        services.secrets.backend_name(),
    );

    let message = if remote_revocation_confirmed {
        "Signed out and revoked session tokens from this device.".to_string()
    } else {
        "Local tokens were cleared, but remote revocation could not be confirmed (you may be offline). You can also disconnect Paperpuff in ChatGPT Settings.".to_string()
    };

    Ok(OAuthSignOutResult {
        status,
        remote_revocation_confirmed,
        message,
    })
}

/// Resolves a valid OAuth access token for inference or model listing, refreshing atomically if near expiry.
pub async fn resolve_valid_oauth_access_token(
    services: &AppServices,
    provider_id: &str,
) -> AppResult<String> {
    let oauth_provider = services.oauth_providers.get(provider_id)?;
    let lock = services
        .oauth_providers
        .refresh_lock(provider_id)
        .ok_or_else(|| AppError::Internal("Missing OAuth refresh lock.".into()))?;

    // Serialize refresh attempts for the same provider so rotating refresh tokens never race.
    let _guard = lock.lock().await;

    let session = load_session(services, provider_id)?.ok_or_else(|| {
        AppError::AiProvider(format!(
            "Not signed in to {}. Click '{}' in Settings -> AI Provider, or switch to API Key mode.",
            oauth_provider.descriptor().auth_method_label,
            oauth_provider.descriptor().sign_in_button_label
        ))
    })?;

    if !session.plan_usage_enabled {
        return Err(AppError::AiProvider(
            "ChatGPT plan usage permission is not enabled for this session. Enable it in Settings -> AI Provider or switch to API Key mode.".into(),
        ));
    }

    if !session.is_access_token_expiring(ACCESS_TOKEN_REFRESH_LEEWAY_SECS) {
        return Ok(session.access_token);
    }

    match oauth_provider.refresh_session(&session).await? {
        OAuthRefreshOutcome::Refreshed(updated) => {
            save_session(services, provider_id, &updated)?;
            if !updated.plan_usage_enabled {
                return Err(AppError::AiProvider(
                    "ChatGPT plan usage permission is no longer active on this session. Re-authorize in Settings -> AI Provider.".into(),
                ));
            }
            Ok(updated.access_token)
        }
        OAuthRefreshOutcome::ReauthRequired(reason) => {
            // Clear unusable tokens while retaining client registration for clean re-sign-in.
            let _ = delete_session(services, provider_id);
            if let Some(mut reg) = load_registration(services, provider_id) {
                reg.needs_reauth = true;
                let _ = save_registration(services, provider_id, &reg);
            }
            Err(AppError::AiProvider(reason))
        }
    }
}

/// Fetches the live models available to an OAuth-authenticated account.
pub async fn list_oauth_models(
    services: &AppServices,
    provider_id: &str,
) -> AppResult<Vec<OAuthModelOption>> {
    let oauth_provider = services.oauth_providers.get(provider_id)?;
    let access_token = resolve_valid_oauth_access_token(services, provider_id).await?;
    oauth_provider.list_models(&access_token).await
}

/// Opens the provider's official usage-management settings page in the user's browser.
/// Only opens the static HTTPS URL registered by the `OAuthProvider` (never accepts arbitrary URLs from UI).
pub fn open_oauth_manage_usage(services: &AppServices, provider_id: &str) -> AppResult<()> {
    let oauth_provider = services.oauth_providers.get(provider_id)?;
    let url = oauth_provider
        .descriptor()
        .manage_usage_url
        .filter(|u| u.starts_with("https://"))
        .ok_or_else(|| {
            AppError::Validation("This provider does not expose a usage settings page.".into())
        })?;

    open::that_detached(&url)
        .map_err(|e| AppError::Internal(format!("Could not open usage settings in browser: {e}")))
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;

    use tempfile::tempdir;

    use super::*;
    use crate::ai::registry::ProviderRegistry;
    use crate::auth::registry::OAuthProviderRegistry;
    use crate::pdf::registry::PdfLayoutRegistry;
    use crate::security::secrets::InMemorySecretStore;
    use crate::storage::sqlite::SqliteRepository;

    fn make_test_services() -> AppServices {
        let dir = tempdir().unwrap();
        let db_path = dir.keep().join("paperpuff.db");
        let secrets: Arc<dyn crate::security::secrets::SecretStore> =
            Arc::new(InMemorySecretStore::new());
        let storage: Arc<dyn crate::storage::repository::StorageRepository> =
            Arc::new(SqliteRepository::open(db_path, &secrets).unwrap());
        AppServices::new(
            storage,
            secrets,
            Arc::new(ProviderRegistry::with_defaults()),
            Arc::new(OAuthProviderRegistry::with_defaults()),
            Arc::new(PdfLayoutRegistry::with_defaults()),
        )
    }

    #[test]
    fn host_id_is_persisted_and_reused_across_calls() {
        let services = make_test_services();
        let first = ensure_host_id(&services).unwrap();
        let second = ensure_host_id(&services).unwrap();
        assert!(first.starts_with("urn:uuid:"));
        assert_eq!(first, second);
    }

    #[test]
    fn oauth_status_never_exposes_tokens_and_reflects_keyring_state() {
        let services = make_test_services();
        let initial = list_oauth_statuses(&services);
        assert_eq!(initial.len(), 1);
        assert_eq!(initial[0].provider_id, "openai");
        assert!(!initial[0].connected);

        let session = OAuthSecretSession {
            provider_id: "openai".into(),
            account_id: "sub_123".into(),
            client_id: "oaiapp_abc".into(),
            email: Some("alex@example.com".into()),
            display_name: Some("Alex".into()),
            issuer: "https://auth.openai.com".into(),
            access_token: "secret_access_token_value".into(),
            refresh_token: Some("secret_refresh_token_value".into()),
            id_token: Some("secret_id_token_value".into()),
            token_type: "Bearer".into(),
            expires_at_epoch: chrono::Utc::now().timestamp() + 3600,
            scopes: vec!["openid".into(), "chatgpt.tokens.use.direct".into()],
            plan_usage_enabled: true,
            saved_at: chrono::Utc::now().to_rfc3339(),
        };
        save_session(&services, "openai", &session).unwrap();

        let debug_str = format!("{session:?}");
        assert!(!debug_str.contains("secret_access_token_value"));
        assert!(!debug_str.contains("secret_refresh_token_value"));
        assert!(!debug_str.contains("secret_id_token_value"));

        let statuses = list_oauth_statuses(&services);
        assert!(statuses[0].connected);
        assert!(statuses[0].plan_usage_enabled);
        assert_eq!(statuses[0].account_label.as_deref(), Some("alex@example.com"));
        let serialized_status = serde_json::to_string(&statuses[0]).unwrap();
        assert!(!serialized_status.contains("secret_access_token_value"));
        assert!(!serialized_status.contains("secret_refresh_token_value"));
    }
}
