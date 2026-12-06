# AI Providers & Extensible OAuth Sign-In

Paperpuff separates **AI inference** (`AiProvider`) from **browser authentication** (`OAuthProvider`) behind clean Rust traits so providers and login methods can evolve independently.

## Built-In Providers & Auth Modes

| Provider | Browser Sign-In (OAuth) | API Key | Local / Offline |
| :--- | :--- | :--- | :--- |
| **OpenAI (ChatGPT)** | **Sign in with ChatGPT** (Plus / Pro plan via Responses API) | OpenAI API Key (Chat Completions) | - |
| **Anthropic (Claude)** | Planned via `OAuthProvider` | Anthropic API Key | - |
| **Google Gemini** | Planned via `OAuthProvider` | Google AI API Key | - |
| **OpenAI-Compatible** | - | Optional (OpenRouter, Groq, etc.) | Ollama, LM Studio, vLLM |
| **Built-in Offline Matcher** | - | Not required | 100% local, zero network (includes offline CV template style synthesizer) |

Every provider above powers job extraction, CV profile prefill, factual CV tailoring, and declarative [AI Template Generation](templates.md#3-ai-generator-online-or-offline).

## How Sign in with ChatGPT Works

Paperpuff implements OpenAI's official open-source [ChatGPT Plan Usage](https://developers.openai.com/siwc/token-sharing-open-source) OAuth 2.0 + PKCE flow with **no central backend and no hardcoded client secrets**:

1. **Host & PKCE Setup**: Paperpuff generates and persists an opaque device identifier (`ext_agent_host_id = urn:uuid:...`) in the OS credential store, opens a temporary loopback listener strictly on `127.0.0.1:<ephemeral_port>/auth/callback`, and creates fresh PKCE S256, `state`, and `nonce` values.
2. **Dynamic Registration & Consent**: Launches your system browser to `https://auth.openai.com/api/accounts/authorize` (`client_id=dynamic_agent_client`, `agent_name_hint=Paperpuff`) requesting identity + `chatgpt.tokens.use.direct` scopes. Returning sign-ins reuse the issued `client_id`.
3. **JWKS Verification**: Exchanges the authorization code at OpenAI's token endpoint, verifies the OIDC ID token signature against OpenAI's published JWKS (`iss`, `aud`, `exp`, `nonce`), and verifies the granted scope.
4. **OS Keyring Storage & Serialized Refresh**: Saves access, refresh, and ID tokens strictly in `SecretStore` (never SQLite or WebView state). Near-expiry refreshes are serialized via a per-provider async mutex so rotating refresh tokens never race.
5. **Responses API Streaming**: Calls `POST https://api.openai.com/v1/responses` with `store: false` and `stream: true`, reading SSE events through `response.completed`.
6. **Sign Out & Revocation**: Revokes the refresh token at OpenAI's discovered `revocation_endpoint` and clears all local tokens while preserving the non-token `client_id` registration.

## Extending Paperpuff with a New OAuth Provider (e.g., Claude or Gemini)

1. Implement `OAuthProvider` in `src-tauri/src/auth/<provider>.rs`:
   - `provider_id()` matching the corresponding `AiProvider::id()`
   - `descriptor()` returning `OAuthProviderDescriptor` (button label, badge, brand ID, manage-usage URL)
   - `callback_path()`, `build_authorize_url()`, `exchange_callback()`, `refresh_session()`, `revoke_session()`, and `list_models()`
2. Register the provider in `OAuthProviderRegistry::with_defaults()` (`src-tauri/src/auth/registry.rs`).
3. Attach `oauth: Some(<YourOAuthProvider>::static_descriptor())` in the matching `AiProvider::metadata()`.
4. Handle `ProviderAuthMethod::OAuth` using `config.oauth_access_token` inside your `AiProvider` implementation.
5. Optionally add a brand SVG in `ProviderBrandIcon` (`src/components/Icons.tsx`). The Settings connection switcher, waiting/cancel bar, model picker, and modal badges all render automatically from metadata.

## Extending Paperpuff with a New AI Provider

1. Implement `AiProvider` (`extract_job`, `extract_profile`, `tailor_cv`, and `generate_template`) in `src-tauri/src/ai/<your_provider>.rs`. For `generate_template`, reuse `TEMPLATE_GENERATION_SYSTEM_PROMPT` and `build_template_generation_user_prompt()` from `src-tauri/src/ai/prompts.rs` - the returned `RawGeneratedTemplate` is validated and WCAG-checked automatically by `template_service.rs`.
2. Register it in `ProviderRegistry::with_defaults()` (`src-tauri/src/ai/registry.rs`).
3. Add a default `ProviderConfig` entry in `AppSettings::default()` (`src-tauri/src/domain/settings.rs`).
