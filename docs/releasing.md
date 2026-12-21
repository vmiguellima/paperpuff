# Building & Releasing Desktop Installers

Paperpuff uses GitHub Actions (`.github/workflows/build-release.yml`) to build native desktop installers for **macOS** and **Windows** automatically.

## Build Matrix

| Platform | Runner | Rust Target | Output Installers |
| :--- | :--- | :--- | :--- |
| **macOS Apple Silicon (M1–M4)** | `macos-latest` | `aarch64-apple-darwin` | `Paperpuff_<version>_aarch64.dmg` |
| **macOS Intel** | `macos-latest` | `x86_64-apple-darwin` | `Paperpuff_<version>_x64.dmg` |
| **Windows (64-bit)** | `windows-latest` | `x86_64-pc-windows-msvc` | `Paperpuff_<version>_x64-setup.exe`, `*.msi` |

## Cutting a New Release

1. Update the version consistently in:
   - `package.json`
   - `src-tauri/Cargo.toml`
   - `src-tauri/tauri.conf.json`
2. Commit and push to `main`, then create and push a version tag:
   ```bash
   git tag v0.2.0
   git push origin v0.2.0
   ```
3. GitHub Actions builds all three targets and attaches the `.dmg`, `.exe`, and `.msi` installers to a **draft GitHub Release** (and also uploads them as workflow artifacts).
4. Review the draft release notes on GitHub and click **Publish release**.
5. Once published, the Paperpuff website (`website/src/lib/useLatestRelease.ts`) automatically fetches the latest release assets so visitors get 1-click macOS & Windows download buttons without navigating GitHub.

## Manual / Preview Builds

You can also trigger **Actions → Build & Release Desktop App (macOS & Windows) → Run workflow**:

- Leave **Release tag** empty to build installers and download them directly from workflow artifacts without creating a GitHub Release.
- Provide a **Release tag** (e.g. `v0.1.0`) to create or attach installers to a release (draft by default, or check **Publish release immediately**).

## Optional macOS Code Signing & Notarization

The workflow works out of the box without signing credentials for community/preview builds. When you are ready to sign and notarize macOS releases, add these GitHub repository secrets:

- `APPLE_CERTIFICATE` (base64-encoded `.p12` Developer ID Application certificate)
- `APPLE_CERTIFICATE_PASSWORD`
- `APPLE_SIGNING_IDENTITY` (e.g. `Developer ID Application: Your Name (TEAMID)`)
- `APPLE_ID`
- `APPLE_PASSWORD` (app-specific password)
- `APPLE_TEAM_ID`

## In-App Auto-Updates (`tauri-plugin-updater`) & Signing Keys

Paperpuff checks for updates on startup (configurable in **Settings → App Updates**) using a two-tier strategy:

1. **Signed In-App Auto-Updates (`tauri-plugin-updater`)** — when a Tauri minisign public key is configured and the release includes `latest.json`, users get 1-click download, cryptographic signature verification, install, and relaunch inside the app.
2. **Automatic GitHub Releases Fallback** — if signing keys are not yet configured or `latest.json` is unavailable for a release/platform, Paperpuff automatically checks the GitHub Releases API, displays the update banner and release notes, and opens the OS/architecture-matched installer download.

### One-Time Setup for Signed In-App Auto-Updates

1. Generate an Ed25519 minisign keypair locally (store the private key safely in a password manager — losing it prevents existing installs from verifying future in-app updates):
   ```bash
   npm run tauri signer generate -- -w ~/.tauri/paperpuff.key
   ```
2. Add these GitHub Actions repository secrets (**Settings → Secrets and variables → Actions**):
   - `TAURI_SIGNING_PRIVATE_KEY`: full contents of `~/.tauri/paperpuff.key`
   - `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`: password chosen during generation (if set)
3. Configure the matching public key (full contents of `~/.tauri/paperpuff.key.pub`) in **either** of two ways:
   - **Recommended**: paste it into `src-tauri/tauri.conf.json` under `plugins.updater.pubkey`, **or**
   - Add it as a GitHub repository variable/secret named `TAURI_SIGNING_PUBLIC_KEY`.
4. Cut a release tag (`v0.x.y`). When `TAURI_SIGNING_PRIVATE_KEY` is present, `.github/workflows/build-release.yml` automatically sets `createUpdaterArtifacts: true`, signs `.app.tar.gz` (macOS Apple Silicon & Intel) and NSIS/MSI installers (Windows), and uploads `latest.json` to the GitHub Release.

