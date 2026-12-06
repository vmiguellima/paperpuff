use std::fmt;

use chrono::Utc;
use serde::{Deserialize, Serialize};

use crate::domain::settings::{OAuthAccountStatus, OAuthProviderDescriptor};

/// Sensitive OAuth token session stored EXCLUSIVELY in the OS secure credential store (`SecretStore`).
/// Never written to SQLite, never serialized to frontend responses, and redacted in `Debug`.
#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OAuthSecretSession {
    pub provider_id: String,
    pub account_id: String,
    pub client_id: String,
    pub email: Option<String>,
    pub display_name: Option<String>,
    pub issuer: String,
    pub access_token: String,
    pub refresh_token: Option<String>,
    pub id_token: Option<String>,
    pub token_type: String,
    pub expires_at_epoch: i64,
    pub scopes: Vec<String>,
    pub plan_usage_enabled: bool,
    pub saved_at: String,
}

impl fmt::Debug for OAuthSecretSession {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.debug_struct("OAuthSecretSession")
            .field("provider_id", &self.provider_id)
            .field("account_id", &self.account_id)
            .field("client_id", &self.client_id)
            .field("email", &self.email)
            .field("issuer", &self.issuer)
            .field("access_token", &"[REDACTED]")
            .field(
                "refresh_token",
                &self.refresh_token.as_ref().map(|_| "[REDACTED]"),
            )
            .field("id_token", &self.id_token.as_ref().map(|_| "[REDACTED]"))
            .field("expires_at_epoch", &self.expires_at_epoch)
            .field("scopes", &self.scopes)
            .field("plan_usage_enabled", &self.plan_usage_enabled)
            .field("saved_at", &self.saved_at)
            .finish()
    }
}

impl OAuthSecretSession {
    /// Returns true if the access token is expired or within `leeway_secs` of expiry.
    pub fn is_access_token_expiring(&self, leeway_secs: i64) -> bool {
        let now = Utc::now().timestamp();
        self.expires_at_epoch <= now + leeway_secs
    }

    pub fn account_label(&self) -> Option<String> {
        self.email
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .or_else(|| {
                self.display_name
                    .as_deref()
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
            })
            .map(ToString::to_string)
    }

    pub fn to_public_status(
        &self,
        descriptor: &OAuthProviderDescriptor,
        storage_backend: &str,
    ) -> OAuthAccountStatus {
        let needs_reauth =
            self.is_access_token_expiring(0) && self.refresh_token.as_deref().is_none();
        OAuthAccountStatus {
            provider_id: self.provider_id.clone(),
            supported: true,
            connected: true,
            account_label: self.account_label(),
            plan_usage_enabled: self.plan_usage_enabled,
            needs_reauth,
            manage_usage_url: descriptor.manage_usage_url.clone(),
            storage_backend: storage_backend.to_string(),
        }
    }
}

/// Non-token registration record retained across sign-outs so dynamic OAuth clients
/// (such as Sign in with ChatGPT) reuse their issued `client_id` on returning sign-ins.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OAuthClientRegistration {
    pub client_id: String,
    pub account_id: Option<String>,
    pub email: Option<String>,
    pub needs_reauth: bool,
}
