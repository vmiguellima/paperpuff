# Architecture & Security

Paperpuff is designed around three principles: **local-first privacy**, **zero CV fabrication**, and **modular extensibility**.

## Layered Codebase Structure

```text
src/                          # React 19 + TypeScript + Vanilla CSS frontend
├── assets/                   # Paperpuff brand logo asset
├── types/domain.ts           # TypeScript contracts mirroring Rust serde schemas
├── services/api.ts           # Typed Tauri IPC gateway
├── layouts/                  # Extensible CV preview layout registry
│   ├── types.ts              # CvLayoutDefinition interface
│   ├── registry.ts           # Built-in & custom template layout resolution
│   ├── templateStyleTokens.ts # Declarative style presets, palettes & contrast helpers
│   ├── classic-editorial/    # Classic Editorial preview component & CSS
│   ├── modern-executive/     # Modern Executive two-column preview component
│   └── configurable/         # ConfigurableTemplateLayout & CSS variables engine
├── components/               # Accessible UI primitives (Radix Select, Modal, ConfirmDialog)
├── features/                 # Feature slices (navigation, profile, templates, tailor, applications, settings)
└── styles/                   # Vanilla CSS design tokens, base, layout, components, print

src-tauri/
├── assets/fonts/             # Embedded Liberation Sans & Liberation Serif TrueType fonts
└── src/                      # Rust Tauri v2 backend
    ├── domain/               # Pure domain models, validation & CvTemplateStyle WCAG sanitizer
    ├── security/             # SecretStore (OS keyring), AES-256-GCM cipher, URL/SSRF guard
    ├── storage/              # StorageRepository trait + encrypted SQLite repository
    ├── parser/               # CV file parser (PDF, DOCX, TXT, MD) & offline extractor
    ├── scraper/              # SSRF-safe HTTP fetcher + HTML / JSON-LD JobPosting parser
    ├── auth/                 # OAuthProvider trait, OAuthProviderRegistry, PKCE, loopback, ChatGPT OAuth
    ├── ai/                   # AiProvider trait, ProviderRegistry, prompts, grounding engine, providers
    ├── pdf/                  # PdfLayoutRenderer trait, PdfLayoutRegistry, EM font measurement, canvas, built-in & styled PDF renderers
    ├── services/             # Application & template orchestration services
    └── commands/             # Thin Tauri IPC command handlers

website/                      # Next.js 15 static-export showcase website (PaperPuff.me)
```

## Security Controls

| Layer | Protection |
| :--- | :--- |
| **API Keys & OAuth Tokens** | Stored exclusively in the OS credential store (**macOS Keychain**, **Windows Credential Manager**, or **Linux Secret Service**) under bundle service `me.paperpuff.app`. Never written to SQLite or returned over IPC. |
| **Log & Debug Safety** | `OAuthSecretSession` and `ProviderRuntimeConfig` implement custom redacted `Debug` formatting so tokens and API keys never appear in logs or panics. |
| **At-Rest Data Encryption** | Profile, application, and custom template records in `paperpuff.db` are encrypted with **AES-256-GCM** using a 256-bit device key stored in the OS credential store, with owner-only filesystem permissions (`0700`/`0600` on Unix). |
| **Job URL Scraping (SSRF Guard)** | Enforces `http`/`https` schemes and blocks loopback, private RFC 1918, link-local, and metadata IP ranges before fetching public job postings. |
| **OAuth Loopback Callback** | Binds ephemerally to `127.0.0.1:0` only during an active sign-in, validates CSRF `state`, OIDC `nonce`, and JWKS JWT signatures, and supports immediate user cancellation. |
| **Least-Privilege Capabilities** | Tauri capabilities (`src-tauri/capabilities/default.json`) grant only `core:default`, `dialog:allow-open`, and `dialog:allow-save`. External browser launches are strictly backend-controlled for verified `https://` URLs. |
| **App Updates & Release Verification** | Update checks and installations are orchestrated entirely in the Rust backend (`src-tauri/src/services/updater_service.rs`) without exposing plugin updater/process permissions to the WebView. Signed in-app updates verify Ed25519 minisign signatures via `tauri-plugin-updater`; fallback download links are strictly allowlisted to `https://github.com/vmiguellima/paperpuff/releases/`. Automatic startup checks can be disabled in Settings for strictly offline startup. |
| **Declarative AI & Custom Templates** | Custom and AI-generated CV templates use a closed, strongly-typed `CvTemplateStyle` JSON token schema (zero raw HTML, CSS, JavaScript, or external URLs). All colors are validated as `#RRGGBB` with WCAG 2.1 AA contrast guardrails, numeric dimensions are clamped to printable bounds, user style prompts are length-bounded and XML-delimited against prompt injection, and candidate PII is never sent during template generation. |

## Strict Factual Grounding (Zero Fabrication)

Every AI provider output passes through `src-tauri/src/ai/grounding.rs` before a tailored CV is created:

1. Every tailored experience and education entry must reference a verified `source_id` from your saved `UserProfile`. Canonical employers, titles, degrees, institutions, and dates are restored directly from your profile.
2. Any unverified skill or language not present in your profile is stripped and logged in `integrity_notes`.
3. Missing vacancy requirements are reported honestly in the **Fact Check** tab instead of being added to your resume.

## CV Templates & Adding New Layouts

Paperpuff ships with two built-in layouts - **Classic Editorial** (`classic-editorial`, single-column) and **Modern Executive** (`modern-executive`, two-column architectural sidebar) - plus the **Template Studio** (`src/features/templates/`) for custom declarative styling and AI template generation, persisted in encrypted SQLite (`custom_templates`) and rendered identically in React preview (`ConfigurableTemplateLayout`) and native Rust PDF export (`src-tauri/src/pdf/styled_renderer.rs`). See [CV Templates & AI Template Studio](templates.md) for the full schema and user guide.

To add another built-in CV layout:

1. Create a React preview component implementing `CvLayoutProps` in `src/layouts/<layout-id>/` and register it in `src/layouts/registry.ts`.
2. Implement `PdfLayoutRenderer` in `src-tauri/src/pdf/` and register it in `PdfLayoutRegistry::with_defaults()` (`src-tauri/src/pdf/registry.rs`).
