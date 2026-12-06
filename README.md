<p align="center">
  <img src="website/public/images/paperpuff-logo.png" alt="Paperpuff logo" width="88" />
</p>

<h1 align="center">Paperpuff</h1>

<p align="center">
  <strong>A calm, local-first desktop app for tailoring CVs to job vacancies - without ever inventing qualifications or experience.</strong>
</p>

<p align="center">
  <a href="https://github.com/vmiguellima/paperpuff/actions/workflows/ci.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/vmiguellima/paperpuff/ci.yml?branch=main&label=CI&style=flat-square" alt="CI status" />
  </a>
  <a href="https://github.com/vmiguellima/paperpuff/actions/workflows/build-release.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/vmiguellima/paperpuff/build-release.yml?label=macOS%20%26%20Windows%20Builds&style=flat-square" alt="Desktop builds" />
  </a>
  <a href="https://github.com/vmiguellima/paperpuff/releases/latest">
    <img src="https://img.shields.io/github/v/release/vmiguellima/paperpuff?include_prereleases&label=Download&color=E0007A&style=flat-square" alt="Latest release" />
  </a>
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-001850?style=flat-square" alt="MIT License" />
  </a>
  <a href="https://github.com/sponsors/vmiguellima">
    <img src="https://img.shields.io/badge/Sponsor-GitHub%20Sponsors-ea4aaa?logo=githubsponsors&logoColor=white&style=flat-square" alt="Sponsor on GitHub" />
  </a>
  <a href="https://buymeacoffee.com/paperpuff">
    <img src="https://img.shields.io/badge/Buy%20Me%20a%20Coffee-Support%20Paperpuff-FFDD00?logo=buymeacoffee&logoColor=101F4F&style=flat-square" alt="Buy Me a Coffee" />
  </a>
</p>

<p align="center">
  <a href="#download">Download</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#features">Features</a> ·
  <a href="#documentation">Docs</a> ·
  <a href="#development">Development</a> ·
  <a href="#support-paperpuff">Support</a>
</p>

---

## Screenshots

<p align="center">
  <img src="website/public/images/showcase-workspace.png" alt="Paperpuff split-pane CV editor and live Classic Editorial preview" width="100%" />
</p>

<table>
  <tr>
    <td width="50%">
      <img src="website/public/images/showcase-import.png" alt="Prefill profile from existing PDF or DOCX CV" width="100%" />
      <p align="center"><strong>Prefill from PDF, DOCX, TXT, or pasted text</strong></p>
    </td>
    <td width="50%">
      <img src="website/public/images/showcase-factcheck.png" alt="Factual grounding and missing job requirements report" width="100%" />
      <p align="center"><strong>Strict Fact Check - matched strengths &amp; honest gaps</strong></p>
    </td>
  </tr>
  <tr>
    <td colspan="2">
      <img src="website/public/images/showcase-tracker.png" alt="Paperpuff application tracker workspace" width="100%" />
      <p align="center"><strong>Calm Application Tracker with status badges, notes, and tailored CV snapshots</strong></p>
    </td>
  </tr>
</table>

---

## Features

- **1-Click Sign in with ChatGPT (No API Key Needed)**: Connect your existing ChatGPT Plus or Pro plan directly in your browser via OpenAI's open-source OAuth 2.0 + PKCE flow (`store: false`, streaming Responses API). Paperpuff never sees your chats or memories, and you stay in full control via ChatGPT Settings → Usage.
- **Bring Your Own AI - or Go 100% Offline**: Switch anytime between **Sign in with ChatGPT**, **OpenAI API Key**, **Anthropic (Claude)**, **Google Gemini**, **OpenAI-Compatible** endpoints (**Ollama**, **LM Studio**, **OpenRouter**, **Groq**), or the zero-network **Built-in Offline Matcher**.
- **Instant Profile Prefill**: Drop an existing `.pdf`, `.docx`, `.txt`, or `.md` resume - or paste text - to prefill your master profile and review every section before saving.
- **Strict Anti-Hallucination Grounding**: A deterministic Rust grounding layer (`src-tauri/src/ai/grounding.rs`) anchors every tailored role, employer, degree, date, skill, and language to verified profile IDs, blocks invented claims, and lists missing requirements transparently in the **Fact Check** tab.
- **CV Templates, Visual Style Studio & AI Template Generator**:
  - Start with two curated built-in layouts - **Classic Editorial** (single-column, ATS-clean) and **Modern Executive** (two-column architectural sidebar) - or try the live playground at [paperpuff.me/templates](https://paperpuff.me/templates).
  - Customize structure (single-column or left/right sidebar), 4 header styles, 4 section heading styles, 6 curated palettes + custom `#RRGGBB` color pickers, 3 bundled font pairings (**Liberation Sans**, **Liberation Serif**, and **Editorial Pairing**), skill displays, bullet markers, spacing/typography sliders, and section order in the **Templates** studio.
  - Generate or iteratively refine custom templates from a plain-English style prompt using any connected AI provider or the zero-network offline style synthesizer - with a closed declarative JSON schema (zero raw HTML/CSS/JS injection), automatic **WCAG 2.1 AA** contrast checks, and zero personal CV data sent to AI.
  - Save up to 50 custom templates locally, set a default layout, or swap templates per application.
- **Side-by-Side Live Editor & 1:1 Vector PDF Export**: Edit tailored bullets inline next to a real-time paper preview (`A4` / `US Letter`) and export crisp, text-selectable vector PDFs with embedded Liberation Sans & Liberation Serif fonts, ISO 32000 EM font wrapping, and multi-page sidebar continuity.
- **Application Tracker**: Track every role alongside its job posting details, tailored CV snapshot, status (`Draft`, `Applied`, `Interviewing`, `Offer`, `Rejected`, `Withdrawn`), applied date, and notes.
- **Local-First Security & OS Keyring**:
  - API keys and OAuth tokens live exclusively in **macOS Keychain**, **Windows Credential Manager**, or **Linux Secret Service** (`me.paperpuff.app`) - never written to SQLite or exposed to the WebView.
  - Profile, application, and custom template records are encrypted at rest with **AES-256-GCM** and owner-only permissions (`0700`/`0600`).
  - Built-in SSRF URL guard protects public job posting fetches.
- **Extensible Interfaces**: Clean trait registries for AI providers (`AiProvider`), browser OAuth providers (`OAuthProvider` - ready for Claude & Gemini), and CV layouts (`CvLayoutDefinition` + `PdfLayoutRenderer` + declarative `CvTemplateStyle`).

---

## Download

Grab the latest prebuilt desktop installer from [GitHub Releases](https://github.com/vmiguellima/paperpuff/releases/latest):

| Platform | Installer |
| :--- | :--- |
| **macOS (Apple Silicon - M1/M2/M3/M4)** | `Paperpuff_*_aarch64.dmg` |
| **macOS (Intel)** | `Paperpuff_*_x64.dmg` |
| **Windows (64-bit)** | `Paperpuff_*_x64-setup.exe` or `*.msi` |

---

## Documentation

Full guides live in [`docs/`](docs/):

- [**Getting Started**](docs/getting-started.md) - Installing Paperpuff, connecting ChatGPT or local AI, prefilling your profile, customizing templates, and exporting your first tailored PDF.
- [**CV Templates & AI Template Studio**](docs/templates.md) - Built-in **Classic Editorial** and **Modern Executive** layouts, visual Style Studio controls, online & offline AI template generation, WCAG contrast checks, and 1:1 vector PDF parity.
- [**AI Providers & Extensible OAuth**](docs/ai-providers-and-oauth.md) - How Sign in with ChatGPT works under the hood, configuring API keys / Ollama, and adding new `AiProvider` or `OAuthProvider` integrations (e.g., Claude or Gemini).
- [**Architecture & Security**](docs/architecture-and-security.md) - Layered Tauri v2 + Rust architecture, OS credential store, AES-256-GCM encryption, SSRF guard, factual grounding engine, declarative template security, and adding CV layouts.
- [**Building & Releasing**](docs/releasing.md) - GitHub Actions macOS & Windows release workflow, tagging releases, and optional Apple code signing / notarization.

---

## Development

### Desktop App (Tauri v2 + React + Rust)

```bash
# Install frontend dependencies
npm install

# Typecheck, run frontend tests, and build UI bundle
npm run typecheck
npm test
npm run build

# Lint and run Rust backend tests
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml

# Launch Paperpuff desktop app in development mode
npm run tauri dev

# Build native desktop distributable
npm run tauri build
```

### Showcase Website (`website/` - Next.js 15)

```bash
cd website
npm install
npm run dev
```

---

## Support Paperpuff

Paperpuff is free, independent, open-source software with no subscriptions, paywalls, or tracking. If it saves you time or helps you land an interview, consider supporting ongoing development:

<p>
  <a href="https://github.com/sponsors/vmiguellima">
    <img src="https://img.shields.io/badge/Sponsor%20on%20GitHub-EA4AAA?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub" height="36" />
  </a>
  &nbsp;
  <a href="https://buymeacoffee.com/paperpuff">
    <img src="https://img.shields.io/badge/Buy%20Me%20a%20Coffee-FFDD00?style=for-the-badge&logo=buymeacoffee&logoColor=101F4F" alt="Buy Me a Coffee" height="36" />
  </a>
</p>

---

## License

Paperpuff is released under the [MIT License](LICENSE).
