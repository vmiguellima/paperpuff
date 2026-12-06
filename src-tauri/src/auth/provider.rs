use async_trait::async_trait;

use crate::auth::loopback::LoopbackCallbackResult;
use crate::auth::session::{OAuthClientRegistration, OAuthSecretSession};
use crate::domain::settings::{OAuthModelOption, OAuthProviderDescriptor};
use crate::error::AppResult;

/// Context prepared before opening the browser for an OAuth PKCE sign-in attempt.
pub struct OAuthStartContext {
    pub redirect_uri: String,
    pub host_id: String,
    pub code_verifier: String,
    pub code_challenge: String,
    pub state: String,
    pub nonce: String,
    pub existing_registration: Option<OAuthClientRegistration>,
    pub retained_id_token: Option<String>,
    pub force_consent: bool,
}

/// Outcome of exchanging an OAuth authorization code.
pub struct OAuthExchangeOutcome {
    pub session: OAuthSecretSession,
    pub registration: OAuthClientRegistration,
}

/// Outcome of attempting an OAuth refresh token exchange.
pub enum OAuthRefreshOutcome {
    /// Refresh succeeded with rotated tokens.
    Refreshed(Box<OAuthSecretSession>),
    /// Refresh token was permanently rejected/revoked/expired; local tokens must be cleared and user asked to sign in again.
    ReauthRequired(String),
}

/// Extensible OAuth provider contract.
///
/// Implement this trait and register the provider in `OAuthProviderRegistry` to add browser-based
/// OAuth sign-in for any AI provider (e.g., Sign in with ChatGPT today, Claude or Gemini later).
#[async_trait]
pub trait OAuthProvider: Send + Sync {
    /// Matches the `AiProvider::id()` that consumes credentials from this OAuth provider.
    fn provider_id(&self) -> &'static str;

    /// Static UI descriptor so the frontend renders OAuth controls without provider-specific hardcoding.
    fn descriptor(&self) -> OAuthProviderDescriptor;

    /// Fixed loopback callback path registered for this provider (e.g. `/auth/callback`).
    fn callback_path(&self) -> &'static str;

    /// Builds the HTTPS authorization URL to launch in the user's system browser.
    fn build_authorize_url(&self, ctx: &OAuthStartContext) -> AppResult<String>;

    /// Validates the loopback callback, exchanges the code for tokens, verifies identity/scopes,
    /// and returns the session + client registration to save in the OS credential store.
    async fn exchange_callback(
        &self,
        ctx: &OAuthStartContext,
        callback: &LoopbackCallbackResult,
    ) -> AppResult<OAuthExchangeOutcome>;

    /// Refreshes an expired or expiring access token using the saved refresh token.
    async fn refresh_session(
        &self,
        session: &OAuthSecretSession,
    ) -> AppResult<OAuthRefreshOutcome>;

    /// Attempts remote revocation of the renewable session on sign-out.
    /// Returns `true` when remote revocation is confirmed, `false` if offline/unreachable.
    async fn revoke_session(&self, session: &OAuthSecretSession) -> bool;

    /// Fetches the live list of models available to this signed-in account.
    async fn list_models(&self, access_token: &str) -> AppResult<Vec<OAuthModelOption>>;
}
