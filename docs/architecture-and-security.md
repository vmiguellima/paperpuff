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
│   ├── registry.ts           # Layout registration
│   └── classic-editorial/    # Classic Editorial preview component & CSS
├── components/               # Accessible UI primitives (Radix Select, Modal, ConfirmDialog)
├── features/                 # Feature slices (navigation, profile, tailor, applications, settings)
└── styles/                   # Vanilla CSS design tokens, base, layout, components, print

src-tauri/src/                # Rust Tauri v2 backend
├── domain/                   # Pure domain models & validation
├── security/                 # SecretStore (OS keyring), AES-256-GCM cipher, URL/SSRF guard
├── storage/                  # StorageRepository trait + encrypted SQLite repository
├── parser/                   # CV file parser (PDF, DOCX, TXT, MD) & offline extractor
├── scraper/                  # SSRF-safe HTTP fetcher + HTML / JSON-LD JobPosting parser
├── auth/                     # OAuthProvider trait, OAuthProviderRegistry, PKCE, loopback, ChatGPT OAuth
├── ai/                       # AiProvider trait, ProviderRegistry, prompts, grounding engine, providers
├── pdf/                      # PdfLayoutRenderer trait, PdfLayoutRegistry, EM font measurement, Classic Editorial PDF
├── services/                 # Application orchestration services
└── commands/                 # Thin Tauri IPC command handlers

website/                      # Next.js 15 static-export showcase website (PaperPuff.me)
```

## Security Controls

| Layer | Protection |
| :--- | :--- |
| **API Keys & OAuth Tokens** | Stored exclusively in the OS credential store (**macOS Keychain**, **Windows Credential Manager**, or **Linux Secret Service**) under bundle service `me.paperpuff.app`. Never written to SQLite or returned over IPC. |
| **Log & Debug Safety** | `OAuthSecretSession` and `ProviderRuntimeConfig` implement custom redacted `Debug` formatting so tokens and API keys never appear in logs or panics. |
| **At-Rest Data Encryption** | Profile and application records in `paperpuff.db` are encrypted with **AES-256-GCM** using a 256-bit device key stored in the OS credential store, with owner-only filesystem permissions (`0700`/`0600` on Unix). |
| **Job URL Scraping (SSRF Guard)** | Enforces `http`/`https` schemes and blocks loopback, private RFC 1918, link-local, and metadata IP ranges before fetching public job postings. |
| **OAuth Loopback Callback** | Binds ephemerally to `127.0.0.1:0` only during an active sign-in, validates CSRF `state`, OIDC `nonce`, and JWKS JWT signatures, and supports immediate user cancellation. |
| **Least-Privilege Capabilities** | Tauri capabilities (`src-tauri/capabilities/default.json`) grant only `core:default`, `dialog:allow-open`, and `dialog:allow-save`. External browser launches are strictly backend-controlled for verified `https://` URLs. |

## Strict Factual Grounding (Zero Fabrication)

Every AI provider output passes through `src-tauri/src/ai/grounding.rs` before a tailored CV is created:

1. Every tailored experience and education entry must reference a verified `source_id` from your saved `UserProfile`. Canonical employers, titles, degrees, institutions, and dates are restored directly from your profile.
2. Any unverified skill or language not present in your profile is stripped and logged in `integrity_notes`.
3. Missing vacancy requirements are reported honestly in the **Fact Check** tab instead of being added to your resume.

## Adding a New CV Layout

1. Create a React preview component implementing `CvLayoutProps` in `src/layouts/<layout-id>/` and register it in `src/layouts/registry.ts`.
2. Implement `PdfLayoutRenderer` in `src-tauri/src/pdf/` and register it in `PdfLayoutRegistry::with_defaults()` (`src-tauri/src/pdf/registry.rs`).
