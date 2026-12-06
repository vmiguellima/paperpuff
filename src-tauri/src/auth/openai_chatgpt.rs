use std::time::Duration;

use async_trait::async_trait;
use chrono::Utc;
use jsonwebtoken::jwk::{AlgorithmParameters, JwkSet};
use jsonwebtoken::{decode, decode_header, Algorithm, DecodingKey, Validation};
use serde::Deserialize;
use url::Url;

use crate::auth::loopback::LoopbackCallbackResult;
use crate::auth::provider::{
    OAuthExchangeOutcome, OAuthProvider, OAuthRefreshOutcome, OAuthStartContext,
};
use crate::auth::session::{OAuthClientRegistration, OAuthSecretSession};
use crate::domain::settings::{OAuthModelOption, OAuthProviderDescriptor};
use crate::error::{AppError, AppResult};

const ISSUER: &str = "https://auth.openai.com";
const OIDC_DISCOVERY_URL: &str = "https://auth.openai.com/.well-known/openid-configuration";
const AUTHORIZE_ENDPOINT: &str = "https://auth.openai.com/api/accounts/authorize";
const TOKEN_ENDPOINT: &str = "https://auth.openai.com/api/accounts/oauth/token";
const DEFAULT_JWKS_URI: &str = "https://auth.openai.com/.well-known/jwks.json";
const API_RESOURCE: &str = "https://api.openai.com/v1";
const MODELS_ENDPOINT: &str = "https://api.openai.com/v1/models";
const DYNAMIC_CLIENT_ENTRYPOINT: &str = "dynamic_agent_client";
const AGENT_NAME_HINT: &str = "Paperpuff";
const CALLBACK_PATH: &str = "/auth/callback";
const MANAGE_USAGE_URL: &str = "https://chatgpt.com/#settings/Usage";
const PLAN_USAGE_SCOPE: &str = "chatgpt.tokens.use.direct";
const REQUESTED_SCOPES: &str =
    "openid profile email offline_access resource.invoke chatgpt.tokens.use.direct";
const HTTP_TIMEOUT_SECS: u64 = 25;

#[derive(Debug, Deserialize)]
struct OidcDiscoveryDocument {
    #[serde(default)]
    issuer: Option<String>,
    #[serde(default)]
    jwks_uri: Option<String>,
    #[serde(default)]
    revocation_endpoint: Option<String>,
}

#[derive(Debug, Deserialize)]
struct TokenEndpointResponse {
    access_token: String,
    #[serde(default)]
    refresh_token: Option<String>,
    #[serde(default)]
    id_token: Option<String>,
    #[serde(default)]
    token_type: Option<String>,
    #[serde(default)]
    expires_in: Option<i64>,
    #[serde(default)]
    scope: Option<String>,
}

#[derive(Debug, Deserialize)]
struct TokenErrorResponse {
    #[serde(default)]
    error: Option<String>,
    #[serde(default)]
    error_description: Option<String>,
}

#[derive(Debug, Deserialize)]
struct IdTokenClaims {
    sub: String,
    #[serde(default)]
    email: Option<String>,
    #[serde(default)]
    name: Option<String>,
    #[serde(default)]
    nonce: Option<String>,
}

/// Official Sign in with ChatGPT (Open-Source ChatGPT Plan Usage) OAuth 2.0 + PKCE provider.
///
/// Follows https://developers.openai.com/siwc/token-sharing-open-source:
/// - Dynamic client registration (`client_id=dynamic_agent_client`, `agent_name_hint=Paperpuff`)
/// - Persistent opaque host ID (`ext_agent_host_id`)
/// - Loopback callback on `http://127.0.0.1:<port>/auth/callback`
/// - JWKS-verified OIDC ID token validation (`iss`, `aud`, `exp`, `nonce`)
/// - Rotating refresh tokens and remote session revocation on sign-out
pub struct OpenAiChatGptOAuthProvider;

impl OpenAiChatGptOAuthProvider {
    pub fn new() -> Self {
        Self
    }

    pub fn static_descriptor() -> OAuthProviderDescriptor {
        OAuthProviderDescriptor {
            brand_id: "chatgpt".to_string(),
            auth_method_label: "ChatGPT Account".to_string(),
            sign_in_button_label: "Continue with ChatGPT".to_string(),
            connected_badge_label: "Using ChatGPT plan".to_string(),
            description: "Complete eligible AI requests in Paperpuff with usage included in your ChatGPT Plus or Pro plan. Paperpuff never sees your chats or memories.".to_string(),
            manage_usage_url: Some(MANAGE_USAGE_URL.to_string()),
        }
    }

    fn build_http_client() -> AppResult<reqwest::Client> {
        reqwest::Client::builder()
            .timeout(Duration::from_secs(HTTP_TIMEOUT_SECS))
            .build()
            .map_err(|e| AppError::AiProvider(format!("Failed to initialize HTTP client: {e}")))
    }

    async fn fetch_discovery(client: &reqwest::Client) -> Option<OidcDiscoveryDocument> {
        let resp = client.get(OIDC_DISCOVERY_URL).send().await.ok()?;
        if !resp.status().is_success() {
            return None;
        }
        resp.json::<OidcDiscoveryDocument>().await.ok()
    }

    async fn validate_id_token(
        client: &reqwest::Client,
        id_token: &str,
        expected_client_id: &str,
        expected_nonce: &str,
    ) -> AppResult<IdTokenClaims> {
        let header = decode_header(id_token).map_err(|e| {
            AppError::Security(format!("Invalid OpenAI ID token header: {e}"))
        })?;

        let discovery = Self::fetch_discovery(client).await;
        let expected_issuer = discovery
            .as_ref()
            .and_then(|d| d.issuer.clone())
            .unwrap_or_else(|| ISSUER.to_string());
        let jwks_uri = discovery
            .as_ref()
            .and_then(|d| d.jwks_uri.clone())
            .unwrap_or_else(|| DEFAULT_JWKS_URI.to_string());

        let jwks_resp = client
            .get(&jwks_uri)
            .send()
            .await
            .map_err(|e| AppError::Security(format!("Failed to fetch OpenAI signing keys: {e}")))?;
        if !jwks_resp.status().is_success() {
            return Err(AppError::Security(format!(
                "OpenAI signing keys endpoint returned HTTP {}.",
                jwks_resp.status().as_u16()
            )));
        }

        let jwks: JwkSet = jwks_resp.json().await.map_err(|e| {
            AppError::Security(format!("Failed to parse OpenAI signing keys (JWKS): {e}"))
        })?;

        let jwk = if let Some(kid) = header.kid.as_deref() {
            jwks.find(kid).ok_or_else(|| {
                AppError::Security(format!(
                    "OpenAI ID token signing key '{kid}' was not found in OpenAI's JWKS."
                ))
            })?
        } else {
            jwks.keys.first().ok_or_else(|| {
                AppError::Security("OpenAI JWKS returned no signing keys.".into())
            })?
        };

        let alg = resolve_jwt_algorithm(header.alg, &jwk.algorithm)?;
        let decoding_key = DecodingKey::from_jwk(jwk).map_err(|e| {
            AppError::Security(format!("Failed to construct OpenAI JWK verification key: {e}"))
        })?;

        let mut validation = Validation::new(alg);
        validation.set_issuer(&[expected_issuer.as_str()]);
        validation.set_audience(&[expected_client_id]);
        validation.validate_exp = true;
        validation.leeway = 60;

        let token_data =
            decode::<IdTokenClaims>(id_token, &decoding_key, &validation).map_err(|e| {
                AppError::Security(format!(
                    "OpenAI ID token verification failed ({e}). Please try signing in again."
                ))
            })?;

        let claims = token_data.claims;
        if claims.nonce.as_deref() != Some(expected_nonce) {
            return Err(AppError::Security(
                "OpenAI ID token nonce mismatch. Aborting sign-in for your security.".into(),
            ));
        }

        if claims.sub.trim().is_empty() {
            return Err(AppError::Security(
                "OpenAI ID token did not include a valid account subject.".into(),
            ));
        }

        Ok(claims)
    }
}

impl Default for OpenAiChatGptOAuthProvider {
    fn default() -> Self {
        Self::new()
    }
}

fn resolve_jwt_algorithm(
    header_alg: Algorithm,
    key_params: &AlgorithmParameters,
) -> AppResult<Algorithm> {
    match (header_alg, key_params) {
        (
            Algorithm::RS256 | Algorithm::RS384 | Algorithm::RS512 | Algorithm::PS256 | Algorithm::PS384 | Algorithm::PS512,
            AlgorithmParameters::RSA(_),
        ) => Ok(header_alg),
        (
            Algorithm::ES256 | Algorithm::ES384,
            AlgorithmParameters::EllipticCurve(_),
        ) => Ok(header_alg),
        _ => Err(AppError::Security(format!(
            "Unsupported or mismatched OpenAI ID token signing algorithm ({header_alg:?})."
        ))),
    }
}

fn parse_scopes(scope_str: Option<&str>) -> Vec<String> {
    scope_str
        .unwrap_or("")
        .split_whitespace()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(ToString::to_string)
        .collect()
}

pub(crate) fn is_terminal_refresh_error(error_code: &str) -> bool {
    matches!(
        error_code.trim().to_ascii_lowercase().as_str(),
        "invalid_grant"
            | "invalid_refresh_token"
            | "token_expired"
            | "refresh_token_expired"
            | "refresh_token_invalidated"
            | "refresh_token_reused"
    )
}

pub(crate) fn parse_openai_models_response(body: &str) -> AppResult<Vec<OAuthModelOption>> {
    let val: serde_json::Value = serde_json::from_str(body)
        .map_err(|e| AppError::AiProvider(format!("Invalid JSON from OpenAI models catalog: {e}")))?;

    // Primary SIWC format: `{ "models": [{ "slug": "...", "display_name": "...", "visibility": "list" }] }`
    if let Some(models) = val.get("models").and_then(|v| v.as_array()) {
        let mut list = Vec::new();
        for item in models {
            if item.get("visibility").and_then(|v| v.as_str()) != Some("list") {
                continue;
            }
            if let Some(slug) = item
                .get("slug")
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
            {
                let display_name = item
                    .get("display_name")
                    .and_then(|v| v.as_str())
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                    .unwrap_or(slug)
                    .to_string();
                list.push(OAuthModelOption {
                    id: slug.to_string(),
                    display_name,
                });
            }
        }
        return Ok(list);
    }

    // Fallback standard OpenAI `/v1/models` format: `{ "data": [{ "id": "..." }] }`
    if let Some(data) = val.get("data").and_then(|v| v.as_array()) {
        let list = data
            .iter()
            .filter_map(|item| {
                let id = item.get("id")?.as_str()?.trim();
                if id.is_empty() {
                    return None;
                }
                Some(OAuthModelOption {
                    id: id.to_string(),
                    display_name: id.to_string(),
                })
            })
            .collect();
        return Ok(list);
    }

    Ok(Vec::new())
}

#[async_trait]
impl OAuthProvider for OpenAiChatGptOAuthProvider {
    fn provider_id(&self) -> &'static str {
        "openai"
    }

    fn descriptor(&self) -> OAuthProviderDescriptor {
        Self::static_descriptor()
    }

    fn callback_path(&self) -> &'static str {
        CALLBACK_PATH
    }

    fn build_authorize_url(&self, ctx: &OAuthStartContext) -> AppResult<String> {
        let mut url = Url::parse(AUTHORIZE_ENDPOINT)
            .map_err(|e| AppError::Internal(format!("Invalid OpenAI authorize endpoint: {e}")))?;

        let existing = ctx.existing_registration.as_ref().filter(|r| {
            !r.client_id.trim().is_empty() && r.client_id.trim() != DYNAMIC_CLIENT_ENTRYPOINT
        });

        let client_id = existing
            .map(|r| r.client_id.trim())
            .unwrap_or(DYNAMIC_CLIENT_ENTRYPOINT);

        {
            let mut pairs = url.query_pairs_mut();
            pairs.append_pair("client_id", client_id);

            // Include `agent_name_hint` ONLY on initial dynamic registration; omit on reauthorization.
            if existing.is_none() {
                pairs.append_pair("agent_name_hint", AGENT_NAME_HINT);
            } else {
                if let Some(id_token) = ctx
                    .retained_id_token
                    .as_deref()
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                {
                    pairs.append_pair("id_token_hint", id_token);
                }
                if let Some(email) = existing
                    .and_then(|r| r.email.as_deref())
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                {
                    pairs.append_pair("login_hint", email);
                }
            }

            pairs.append_pair("ext_agent_host_id", ctx.host_id.trim());
            pairs.append_pair("response_type", "code");
            pairs.append_pair("redirect_uri", &ctx.redirect_uri);
            pairs.append_pair("scope", REQUESTED_SCOPES);
            pairs.append_pair("resource", API_RESOURCE);
            pairs.append_pair("state", &ctx.state);
            pairs.append_pair("nonce", &ctx.nonce);
            pairs.append_pair("code_challenge_method", "S256");
            pairs.append_pair("code_challenge", &ctx.code_challenge);

            if ctx.force_consent {
                pairs.append_pair("prompt", "consent");
            }
        }

        Ok(url.to_string())
    }

    async fn exchange_callback(
        &self,
        ctx: &OAuthStartContext,
        callback: &LoopbackCallbackResult,
    ) -> AppResult<OAuthExchangeOutcome> {
        if callback.state.as_deref() != Some(ctx.state.as_str()) {
            return Err(AppError::Security(
                "Sign-in state verification failed (CSRF protection). Please try again.".into(),
            ));
        }

        if let Some(err_code) = callback.error.as_deref() {
            if err_code == "access_denied" {
                return Err(AppError::Validation(
                    "ChatGPT sign-in was declined. No account permissions were granted.".into(),
                ));
            }
            let desc = callback
                .error_description
                .as_deref()
                .filter(|s| !s.trim().is_empty())
                .unwrap_or("Authorization failed.");
            return Err(AppError::AiProvider(format!(
                "Sign in with ChatGPT failed ({err_code}): {desc}"
            )));
        }

        let code = callback
            .code
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .ok_or_else(|| {
                AppError::AiProvider(
                    "OpenAI callback did not return an authorization code. Please try again.".into(),
                )
            })?;

        let existing = ctx.existing_registration.as_ref().filter(|r| {
            !r.client_id.trim().is_empty() && r.client_id.trim() != DYNAMIC_CLIENT_ENTRYPOINT
        });

        let issued_client_id = match existing {
            Some(saved) => {
                if let Some(returned) = callback
                    .client_id
                    .as_deref()
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                {
                    if returned != saved.client_id.trim() {
                        return Err(AppError::Security(
                            "OpenAI returned a different client registration than expected. Sign-in aborted to protect your existing registration.".into(),
                        ));
                    }
                }
                saved.client_id.trim().to_string()
            }
            None => {
                let returned = callback
                    .client_id
                    .as_deref()
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                    .ok_or_else(|| {
                        AppError::AiProvider(
                            "OpenAI registration was incomplete (no issued client_id returned). Please try signing in again.".into(),
                        )
                    })?;
                if returned == DYNAMIC_CLIENT_ENTRYPOINT {
                    return Err(AppError::Security(
                        "Invalid OpenAI client registration returned. Please try again.".into(),
                    ));
                }
                returned.to_string()
            }
        };

        let client = Self::build_http_client()?;
        let form_params = [
            ("grant_type", "authorization_code"),
            ("client_id", issued_client_id.as_str()),
            ("code", code),
            ("code_verifier", ctx.code_verifier.as_str()),
            ("redirect_uri", ctx.redirect_uri.as_str()),
            ("resource", API_RESOURCE),
        ];

        let resp = client
            .post(TOKEN_ENDPOINT)
            .form(&form_params)
            .send()
            .await
            .map_err(|e| {
                AppError::AiProvider(format!("Failed to reach OpenAI token endpoint: {e}"))
            })?;

        let status = resp.status();
        let body = resp.text().await.map_err(|e| {
            AppError::AiProvider(format!("Failed to read OpenAI token response: {e}"))
        })?;

        if !status.is_success() {
            let parsed_err = serde_json::from_str::<TokenErrorResponse>(&body).ok();
            let err_code = parsed_err
                .as_ref()
                .and_then(|e| e.error.as_deref())
                .unwrap_or("token_exchange_failed");
            let err_desc = parsed_err
                .as_ref()
                .and_then(|e| e.error_description.as_deref())
                .filter(|s| !s.trim().is_empty())
                .unwrap_or("OpenAI rejected the sign-in code exchange.");
            return Err(AppError::AiProvider(format!(
                "OpenAI token exchange failed ({err_code}): {err_desc}"
            )));
        }

        let token_resp: TokenEndpointResponse = serde_json::from_str(&body).map_err(|e| {
            AppError::AiProvider(format!("Invalid JSON from OpenAI token endpoint: {e}"))
        })?;

        let id_token = token_resp
            .id_token
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .ok_or_else(|| {
                AppError::Security("OpenAI token response did not include an ID token.".into())
            })?;

        let claims =
            Self::validate_id_token(&client, id_token, &issued_client_id, &ctx.nonce).await?;

        // For returning accounts, verify identity matches before replacing saved credentials.
        if let Some(expected_sub) = existing
            .and_then(|r| r.account_id.as_deref())
            .filter(|s| !s.trim().is_empty())
        {
            if claims.sub != expected_sub {
                return Err(AppError::Security(
                    "The signed-in ChatGPT account did not match the saved registration. Sign out first to switch accounts.".into(),
                ));
            }
        }

        let granted_scopes = parse_scopes(token_resp.scope.as_deref());
        let plan_usage_enabled = granted_scopes.iter().any(|s| s == PLAN_USAGE_SCOPE);
        let expires_in = token_resp.expires_in.unwrap_or(3600).max(60);
        let now = Utc::now();

        let session = OAuthSecretSession {
            provider_id: self.provider_id().to_string(),
            account_id: claims.sub.clone(),
            client_id: issued_client_id.clone(),
            email: claims.email.clone(),
            display_name: claims.name.clone(),
            issuer: ISSUER.to_string(),
            access_token: token_resp.access_token,
            refresh_token: token_resp.refresh_token,
            id_token: Some(id_token.to_string()),
            token_type: token_resp
                .token_type
                .unwrap_or_else(|| "Bearer".to_string()),
            expires_at_epoch: now.timestamp() + expires_in,
            scopes: granted_scopes,
            plan_usage_enabled,
            saved_at: now.to_rfc3339(),
        };

        let registration = OAuthClientRegistration {
            client_id: issued_client_id,
            account_id: Some(claims.sub),
            email: claims.email,
            needs_reauth: false,
        };

        Ok(OAuthExchangeOutcome {
            session,
            registration,
        })
    }

    async fn refresh_session(
        &self,
        session: &OAuthSecretSession,
    ) -> AppResult<OAuthRefreshOutcome> {
        let Some(refresh_token) = session
            .refresh_token
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
        else {
            return Ok(OAuthRefreshOutcome::ReauthRequired(
                "Your ChatGPT session expired and no refresh token is available. Please sign in again.".into(),
            ));
        };

        if session.client_id.trim().is_empty()
            || session.client_id.trim() == DYNAMIC_CLIENT_ENTRYPOINT
        {
            return Ok(OAuthRefreshOutcome::ReauthRequired(
                "Saved ChatGPT client registration is incomplete. Please sign in again.".into(),
            ));
        }

        let client = Self::build_http_client()?;
        // Omit `scope` per OpenAI spec so the existing grant is preserved.
        let form_params = [
            ("grant_type", "refresh_token"),
            ("client_id", session.client_id.as_str()),
            ("refresh_token", refresh_token),
            ("resource", API_RESOURCE),
        ];

        let resp = client
            .post(TOKEN_ENDPOINT)
            .form(&form_params)
            .send()
            .await
            .map_err(|e| {
                AppError::AiProvider(format!(
                    "Could not reach OpenAI to refresh your ChatGPT session (credentials preserved): {e}"
                ))
            })?;

        let status = resp.status();
        let body = resp.text().await.map_err(|e| {
            AppError::AiProvider(format!("Failed reading OpenAI refresh response: {e}"))
        })?;

        if !status.is_success() {
            let parsed_err = serde_json::from_str::<TokenErrorResponse>(&body).ok();
            let err_code = parsed_err
                .as_ref()
                .and_then(|e| e.error.as_deref())
                .unwrap_or("");

            if is_terminal_refresh_error(err_code) {
                return Ok(OAuthRefreshOutcome::ReauthRequired(
                    "Your ChatGPT session expired or was disconnected in ChatGPT settings. Please sign in again.".into(),
                ));
            }

            if err_code == "invalid_client" {
                return Ok(OAuthRefreshOutcome::ReauthRequired(
                    "Your ChatGPT app registration is no longer valid. Please sign in again.".into(),
                ));
            }

            let desc = parsed_err
                .as_ref()
                .and_then(|e| e.error_description.as_deref())
                .filter(|s| !s.trim().is_empty())
                .unwrap_or("Temporary OpenAI authentication error.");
            return Err(AppError::AiProvider(format!(
                "Could not refresh ChatGPT session (HTTP {}): {desc}",
                status.as_u16()
            )));
        }

        let token_resp: TokenEndpointResponse = serde_json::from_str(&body).map_err(|e| {
            AppError::AiProvider(format!("Invalid JSON from OpenAI refresh endpoint: {e}"))
        })?;

        let now = Utc::now();
        let expires_in = token_resp.expires_in.unwrap_or(3600).max(60);
        let scopes = match token_resp.scope.as_deref() {
            Some(raw) if !raw.trim().is_empty() => parse_scopes(Some(raw)),
            _ => session.scopes.clone(),
        };
        let plan_usage_enabled = scopes.iter().any(|s| s == PLAN_USAGE_SCOPE);

        let updated = OAuthSecretSession {
            provider_id: session.provider_id.clone(),
            account_id: session.account_id.clone(),
            client_id: session.client_id.clone(),
            email: session.email.clone(),
            display_name: session.display_name.clone(),
            issuer: session.issuer.clone(),
            access_token: token_resp.access_token,
            refresh_token: token_resp.refresh_token.or_else(|| session.refresh_token.clone()),
            id_token: token_resp.id_token.or_else(|| session.id_token.clone()),
            token_type: token_resp
                .token_type
                .unwrap_or_else(|| session.token_type.clone()),
            expires_at_epoch: now.timestamp() + expires_in,
            scopes,
            plan_usage_enabled,
            saved_at: now.to_rfc3339(),
        };

        Ok(OAuthRefreshOutcome::Refreshed(Box::new(updated)))
    }

    async fn revoke_session(&self, session: &OAuthSecretSession) -> bool {
        let Some(refresh_token) = session
            .refresh_token
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
        else {
            return true;
        };

        let Ok(client) = Self::build_http_client() else {
            return false;
        };

        let Some(revocation_endpoint) = Self::fetch_discovery(&client)
            .await
            .and_then(|d| d.revocation_endpoint)
            .filter(|u| u.starts_with("https://"))
        else {
            return false;
        };

        let form_params = [
            ("token", refresh_token),
            ("token_type_hint", "refresh_token"),
            ("client_id", session.client_id.as_str()),
        ];

        for attempt in 0..2 {
            match client.post(&revocation_endpoint).form(&form_params).send().await {
                Ok(resp) if resp.status().is_success() => return true,
                Ok(resp) if resp.status().is_client_error() => return false,
                _ => {
                    if attempt == 0 {
                        tokio::time::sleep(Duration::from_millis(400)).await;
                    }
                }
            }
        }

        false
    }

    async fn list_models(&self, access_token: &str) -> AppResult<Vec<OAuthModelOption>> {
        let client = Self::build_http_client()?;
        let resp = client
            .get(MODELS_ENDPOINT)
            .bearer_auth(access_token.trim())
            .send()
            .await
            .map_err(|e| {
                AppError::AiProvider(format!(
                    "Failed to fetch available ChatGPT models from OpenAI: {e}"
                ))
            })?;

        let status = resp.status();
        let body = resp.text().await.map_err(|e| {
            AppError::AiProvider(format!("Failed to read OpenAI models response: {e}"))
        })?;

        if !status.is_success() {
            return Err(AppError::AiProvider(format!(
                "OpenAI models endpoint returned HTTP {}: {}",
                status.as_u16(),
                crate::ai::openai::extract_api_error_message(&body)
            )));
        }

        parse_openai_models_response(&body)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_context(existing: Option<OAuthClientRegistration>, force_consent: bool) -> OAuthStartContext {
        OAuthStartContext {
            redirect_uri: "http://127.0.0.1:43210/auth/callback".into(),
            host_id: "urn:uuid:11111111-2222-4333-8444-555555555555".into(),
            code_verifier: "verifier".into(),
            code_challenge: "challenge_s256".into(),
            state: "state_abc".into(),
            nonce: "nonce_xyz".into(),
            existing_registration: existing,
            retained_id_token: Some("eyJ.retained.token".into()),
            force_consent,
        }
    }

    #[test]
    fn first_time_authorize_url_uses_dynamic_agent_client_and_hint() {
        let provider = OpenAiChatGptOAuthProvider::new();
        let url_str = provider
            .build_authorize_url(&sample_context(None, false))
            .unwrap();
        let url = Url::parse(&url_str).unwrap();
        let params: std::collections::HashMap<String, String> = url.query_pairs().into_owned().collect();

        assert_eq!(url.origin().ascii_serialization(), "https://auth.openai.com");
        assert_eq!(url.path(), "/api/accounts/authorize");
        assert_eq!(params.get("client_id").map(String::as_str), Some("dynamic_agent_client"));
        assert_eq!(params.get("agent_name_hint").map(String::as_str), Some("Paperpuff"));
        assert!(!params.contains_key("id_token_hint"));
        assert!(!params.contains_key("login_hint"));
        assert!(!params.contains_key("prompt"));
        assert_eq!(
            params.get("ext_agent_host_id").map(String::as_str),
            Some("urn:uuid:11111111-2222-4333-8444-555555555555")
        );
        assert_eq!(params.get("resource").map(String::as_str), Some("https://api.openai.com/v1"));
        assert_eq!(params.get("code_challenge_method").map(String::as_str), Some("S256"));
        assert!(params
            .get("scope")
            .unwrap()
            .contains("chatgpt.tokens.use.direct"));
    }

    #[test]
    fn reauth_url_reuses_issued_client_id_omits_agent_name_and_includes_hints() {
        let provider = OpenAiChatGptOAuthProvider::new();
        let reg = OAuthClientRegistration {
            client_id: "oaiapp_12345".into(),
            account_id: Some("user_sub_1".into()),
            email: Some("alex@example.com".into()),
            needs_reauth: false,
        };
        let url_str = provider
            .build_authorize_url(&sample_context(Some(reg), true))
            .unwrap();
        let url = Url::parse(&url_str).unwrap();
        let params: std::collections::HashMap<String, String> = url.query_pairs().into_owned().collect();

        assert_eq!(params.get("client_id").map(String::as_str), Some("oaiapp_12345"));
        assert!(!params.contains_key("agent_name_hint"));
        assert_eq!(params.get("id_token_hint").map(String::as_str), Some("eyJ.retained.token"));
        assert_eq!(params.get("login_hint").map(String::as_str), Some("alex@example.com"));
        assert_eq!(params.get("prompt").map(String::as_str), Some("consent"));
    }

    #[test]
    fn parses_siwc_models_catalog_preserving_order_and_filtering_visibility() {
        let payload = r#"{
            "models": [
                {"slug": "gpt-6.2-sol", "display_name": "GPT-6.2 Sol", "visibility": "list"},
                {"slug": "internal-hidden", "display_name": "Hidden", "visibility": "hide"},
                {"slug": "gpt-6.1-sol", "display_name": "GPT-6.1 Sol", "visibility": "list"}
            ]
        }"#;
        let models = parse_openai_models_response(payload).unwrap();
        assert_eq!(models.len(), 2);
        assert_eq!(models[0].id, "gpt-6.2-sol");
        assert_eq!(models[0].display_name, "GPT-6.2 Sol");
        assert_eq!(models[1].id, "gpt-6.1-sol");
    }

    #[test]
    fn detects_terminal_refresh_errors() {
        assert!(is_terminal_refresh_error("invalid_grant"));
        assert!(is_terminal_refresh_error("refresh_token_reused"));
        assert!(is_terminal_refresh_error("refresh_token_expired"));
        assert!(!is_terminal_refresh_error("temporarily_unavailable"));
    }
}
