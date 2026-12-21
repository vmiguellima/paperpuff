use std::sync::Mutex as StdMutex;
use std::time::Duration;

use chrono::{DateTime, Utc};
use serde::Deserialize;
use tauri::ipc::Channel;
use tauri::{AppHandle, Manager};

#[cfg(not(any(target_os = "android", target_os = "ios")))]
use tauri_plugin_updater::{Update, UpdaterExt};
#[cfg(not(any(target_os = "android", target_os = "ios")))]
use tokio::sync::Mutex as AsyncMutex;

use crate::domain::updater::{
    is_newer_version, normalize_version_tag, pick_asset_for_platform, release_tag_url,
    validate_official_release_url, AppVersionInfo, GithubReleaseAsset, UpdateCheckResult,
    UpdateCheckStatus, UpdateDownloadEvent, UpdateOpenTarget, UpdateSource,
    GITHUB_LATEST_RELEASE_API_URL, GITHUB_RELEASES_PAGE_URL, UPDATER_LATEST_JSON_URL,
};
use crate::error::{AppError, AppResult};

const UPDATE_CHECK_TIMEOUT_SECS: u64 = 12;
const UPDATE_DOWNLOAD_TIMEOUT_SECS: u64 = 300;

/// Verified release links cached from the most recent update check so external
/// browser opens never accept arbitrary URLs from the frontend.
#[derive(Debug, Clone)]
struct CachedReleaseLinks {
    release_page_url: String,
    installer_download_url: Option<String>,
}

impl Default for CachedReleaseLinks {
    fn default() -> Self {
        Self {
            release_page_url: GITHUB_RELEASES_PAGE_URL.to_string(),
            installer_download_url: None,
        }
    }
}

/// Managed runtime state for pending signed updates and verified fallback links.
pub struct UpdaterRuntimeState {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    pending_update: AsyncMutex<Option<Update>>,
    cached_links: StdMutex<CachedReleaseLinks>,
}

impl Default for UpdaterRuntimeState {
    fn default() -> Self {
        Self {
            #[cfg(not(any(target_os = "android", target_os = "ios")))]
            pending_update: AsyncMutex::new(None),
            cached_links: StdMutex::new(CachedReleaseLinks::default()),
        }
    }
}

impl UpdaterRuntimeState {
    fn set_links(&self, release_page_url: String, installer_download_url: Option<String>) {
        if let Ok(mut links) = self.cached_links.lock() {
            links.release_page_url = validate_official_release_url(&release_page_url)
                .unwrap_or_else(|| GITHUB_RELEASES_PAGE_URL.to_string());
            links.installer_download_url = installer_download_url
                .as_deref()
                .and_then(validate_official_release_url);
        }
    }

    fn resolve_open_url(&self, target: UpdateOpenTarget) -> String {
        let links = self
            .cached_links
            .lock()
            .map(|g| g.clone())
            .unwrap_or_default();
        match target {
            UpdateOpenTarget::Installer => links
                .installer_download_url
                .unwrap_or(links.release_page_url),
            UpdateOpenTarget::ReleasePage => links.release_page_url,
        }
    }
}

/// Optional compile-time override for the Tauri updater public key (e.g. from CI env).
pub fn compile_time_updater_pubkey() -> Option<&'static str> {
    option_env!("TAURI_SIGNING_PUBLIC_KEY")
        .map(str::trim)
        .filter(|s| !s.is_empty())
}

/// Resolves the configured updater public key from either compile-time env or `tauri.conf.json`.
pub fn resolve_configured_updater_pubkey(app: &AppHandle) -> Option<String> {
    if let Some(env_key) = compile_time_updater_pubkey() {
        return Some(env_key.to_string());
    }

    app.config()
        .plugins
        .0
        .get("updater")
        .and_then(|v| v.get("pubkey"))
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(ToOwned::to_owned)
}

/// Returns current version, platform/arch, and whether signed in-app auto-updates are configured.
pub fn get_app_version_info(app: &AppHandle) -> AppVersionInfo {
    AppVersionInfo {
        current_version: app.package_info().version.to_string(),
        platform: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
        native_updater_configured: resolve_configured_updater_pubkey(app).is_some(),
    }
}

/// Checks for application updates.
///
/// Strategy:
/// 1. When a Tauri updater public key is configured on desktop, tries the signed
///    `tauri-plugin-updater` endpoint (`latest.json`) first so users get 1-click
///    cryptographically verified in-app updates.
/// 2. If the public key is not yet configured, or if the signed manifest cannot be
///    fetched (e.g. a release predates `latest.json` or does not target this OS),
///    transparently falls back to checking the official GitHub Releases API and
///    matches the direct installer for the user's OS and architecture.
pub async fn check_for_updates(app: &AppHandle) -> UpdateCheckResult {
    let current_version = app.package_info().version.to_string();
    let state = app.state::<UpdaterRuntimeState>();

    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        if let Some(pubkey) = resolve_configured_updater_pubkey(app) {
            match check_via_tauri_updater(app, &state, &current_version, &pubkey).await {
                Ok(result) => return result,
                Err(native_err) => {
                    // Fall back to GitHub Releases API if latest.json isn't published yet
                    // or isn't available for this platform/build.
                    let mut fallback = check_via_github_releases(
                        &state,
                        &current_version,
                        std::env::consts::OS,
                        std::env::consts::ARCH,
                    )
                    .await;

                    if fallback.status == UpdateCheckStatus::Error {
                        fallback.message = Some(format!(
                            "Could not check for updates right now. ({native_err})"
                        ));
                    }
                    return fallback;
                }
            }
        }
    }

    check_via_github_releases(
        &state,
        &current_version,
        std::env::consts::OS,
        std::env::consts::ARCH,
    )
    .await
}

#[cfg(not(any(target_os = "android", target_os = "ios")))]
async fn check_via_tauri_updater(
    app: &AppHandle,
    state: &UpdaterRuntimeState,
    current_version: &str,
    pubkey: &str,
) -> Result<UpdateCheckResult, String> {
    let endpoint = url::Url::parse(UPDATER_LATEST_JSON_URL)
        .map_err(|e| format!("Invalid updater endpoint URL: {e}"))?;

    let updater = app
        .updater_builder()
        .pubkey(pubkey)
        .endpoints(vec![endpoint])
        .map_err(|e| e.to_string())?
        .timeout(Duration::from_secs(UPDATE_CHECK_TIMEOUT_SECS))
        .build()
        .map_err(|e| e.to_string())?;

    let checked_at = Utc::now().to_rfc3339();
    let maybe_update = updater.check().await.map_err(|e| e.to_string())?;

    match maybe_update {
        Some(update) => {
            let latest_version = normalize_version_tag(&update.version);
            let release_page = release_tag_url(&latest_version);
            let published_at = update.date.and_then(|d| {
                DateTime::<Utc>::from_timestamp(d.unix_timestamp(), 0).map(|dt| dt.to_rfc3339())
            });
            let release_notes = update
                .body
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(ToOwned::to_owned);

            state.set_links(release_page.clone(), None);
            *state.pending_update.lock().await = Some(update);

            Ok(UpdateCheckResult {
                status: UpdateCheckStatus::UpdateAvailable,
                current_version: current_version.to_string(),
                latest_version: Some(latest_version.clone()),
                release_name: Some(format!("Paperpuff v{latest_version}")),
                release_notes,
                published_at,
                release_page_url: release_page,
                source: Some(UpdateSource::TauriUpdater),
                can_auto_install: true,
                matched_asset: None,
                checked_at,
                message: None,
            })
        }
        None => {
            *state.pending_update.lock().await = None;
            state.set_links(GITHUB_RELEASES_PAGE_URL.to_string(), None);

            Ok(UpdateCheckResult {
                status: UpdateCheckStatus::UpToDate,
                current_version: current_version.to_string(),
                latest_version: Some(normalize_version_tag(current_version)),
                release_name: None,
                release_notes: None,
                published_at: None,
                release_page_url: GITHUB_RELEASES_PAGE_URL.to_string(),
                source: Some(UpdateSource::TauriUpdater),
                can_auto_install: false,
                matched_asset: None,
                checked_at,
                message: Some("You are running the latest version of Paperpuff.".to_string()),
            })
        }
    }
}

#[derive(Debug, Deserialize)]
struct GithubLatestReleaseResponse {
    tag_name: Option<String>,
    name: Option<String>,
    body: Option<String>,
    html_url: Option<String>,
    published_at: Option<String>,
    #[serde(default)]
    draft: bool,
    #[serde(default)]
    prerelease: bool,
    #[serde(default)]
    assets: Vec<GithubReleaseAsset>,
}

async fn check_via_github_releases(
    state: &UpdaterRuntimeState,
    current_version: &str,
    os: &str,
    arch: &str,
) -> UpdateCheckResult {
    let checked_at = Utc::now().to_rfc3339();
    let user_agent = format!(
        "Paperpuff/{current_version} (+https://github.com/vmiguellima/paperpuff)"
    );

    let client = match reqwest::Client::builder()
        .timeout(Duration::from_secs(UPDATE_CHECK_TIMEOUT_SECS))
        .user_agent(user_agent)
        .build()
    {
        Ok(c) => c,
        Err(e) => {
            return error_check_result(
                current_version,
                checked_at,
                format!("Could not initialize update check client: {e}"),
            );
        }
    };

    let response = match client
        .get(GITHUB_LATEST_RELEASE_API_URL)
        .header(reqwest::header::ACCEPT, "application/vnd.github+json")
        .header("X-GitHub-Api-Version", "2022-11-28")
        .send()
        .await
    {
        Ok(res) => res,
        Err(_) => {
            return error_check_result(
                current_version,
                checked_at,
                "Could not reach GitHub to check for updates. Check your internet connection and try again."
                    .to_string(),
            );
        }
    };

    let status = response.status();
    if status.as_u16() == 403 || status.as_u16() == 429 {
        return error_check_result(
            current_version,
            checked_at,
            "GitHub API rate limit reached. Please try checking again in a few minutes or open GitHub Releases directly."
                .to_string(),
        );
    }

    if !status.is_success() {
        return error_check_result(
            current_version,
            checked_at,
            format!("GitHub Releases returned HTTP {}. Please try again later.", status.as_u16()),
        );
    }

    let payload: GithubLatestReleaseResponse = match response.json().await {
        Ok(p) => p,
        Err(e) => {
            return error_check_result(
                current_version,
                checked_at,
                format!("Could not parse latest release details from GitHub: {e}"),
            );
        }
    };

    let result = build_github_check_result(current_version, payload, os, arch, checked_at);

    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        *state.pending_update.lock().await = None;
    }

    state.set_links(
        result.release_page_url.clone(),
        result
            .matched_asset
            .as_ref()
            .map(|a| a.download_url.clone()),
    );

    result
}

fn build_github_check_result(
    current_version: &str,
    payload: GithubLatestReleaseResponse,
    os: &str,
    arch: &str,
    checked_at: String,
) -> UpdateCheckResult {
    if payload.draft || payload.prerelease {
        return UpdateCheckResult {
            status: UpdateCheckStatus::UpToDate,
            current_version: current_version.to_string(),
            latest_version: Some(normalize_version_tag(current_version)),
            release_name: None,
            release_notes: None,
            published_at: None,
            release_page_url: GITHUB_RELEASES_PAGE_URL.to_string(),
            source: Some(UpdateSource::GithubReleases),
            can_auto_install: false,
            matched_asset: None,
            checked_at,
            message: Some("No newer stable release is published yet.".to_string()),
        };
    }

    let Some(raw_tag) = payload.tag_name.as_deref() else {
        return error_check_result(
            current_version,
            checked_at,
            "Latest GitHub release response did not include a version tag.".to_string(),
        );
    };

    let latest_version = normalize_version_tag(raw_tag);
    let release_page_url = payload
        .html_url
        .as_deref()
        .and_then(validate_official_release_url)
        .unwrap_or_else(|| release_tag_url(&latest_version));

    if !is_newer_version(current_version, &latest_version) {
        return UpdateCheckResult {
            status: UpdateCheckStatus::UpToDate,
            current_version: current_version.to_string(),
            latest_version: Some(latest_version),
            release_name: payload.name,
            release_notes: None,
            published_at: payload.published_at,
            release_page_url,
            source: Some(UpdateSource::GithubReleases),
            can_auto_install: false,
            matched_asset: None,
            checked_at,
            message: Some("You are running the latest version of Paperpuff.".to_string()),
        };
    }

    let matched_asset = pick_asset_for_platform(&payload.assets, os, arch);
    let release_notes = payload
        .body
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(ToOwned::to_owned);

    UpdateCheckResult {
        status: UpdateCheckStatus::UpdateAvailable,
        current_version: current_version.to_string(),
        latest_version: Some(latest_version.clone()),
        release_name: payload
            .name
            .filter(|n| !n.trim().is_empty())
            .or_else(|| Some(format!("Paperpuff v{latest_version}"))),
        release_notes,
        published_at: payload.published_at,
        release_page_url,
        source: Some(UpdateSource::GithubReleases),
        can_auto_install: false,
        matched_asset,
        checked_at,
        message: None,
    }
}

fn error_check_result(
    current_version: &str,
    checked_at: String,
    message: String,
) -> UpdateCheckResult {
    UpdateCheckResult {
        status: UpdateCheckStatus::Error,
        current_version: current_version.to_string(),
        latest_version: None,
        release_name: None,
        release_notes: None,
        published_at: None,
        release_page_url: GITHUB_RELEASES_PAGE_URL.to_string(),
        source: None,
        can_auto_install: false,
        matched_asset: None,
        checked_at,
        message: Some(message),
    }
}

/// Downloads, cryptographically verifies, and installs the cached native update,
/// streaming progress events over `on_event`.
pub async fn install_available_update(
    app: &AppHandle,
    on_event: Channel<UpdateDownloadEvent>,
) -> AppResult<()> {
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        let _ = (app, on_event);
        return Err(AppError::Updater(
            "In-app auto-updates are only supported on desktop platforms.".into(),
        ));
    }

    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        let state = app.state::<UpdaterRuntimeState>();
        let mut guard = state.pending_update.lock().await;
        let Some(mut update) = guard.take() else {
            return Err(AppError::Updater(
                "No signed in-app update is ready to install. Check for updates again or download the installer from GitHub Releases."
                    .into(),
            ));
        };

        update.timeout = Some(Duration::from_secs(UPDATE_DOWNLOAD_TIMEOUT_SECS));

        let mut started = false;
        let mut downloaded_bytes: u64 = 0;

        let install_result = update
            .download_and_install(
                |chunk_length, content_length| {
                    if !started {
                        let _ = on_event.send(UpdateDownloadEvent::Started { content_length });
                        started = true;
                    }
                    downloaded_bytes = downloaded_bytes.saturating_add(chunk_length as u64);
                    let _ = on_event.send(UpdateDownloadEvent::Progress {
                        chunk_length,
                        downloaded_bytes,
                        content_length,
                    });
                },
                || {
                    let _ = on_event.send(UpdateDownloadEvent::Installing);
                },
            )
            .await;

        match install_result {
            Ok(()) => {
                let _ = on_event.send(UpdateDownloadEvent::Finished {
                    restart_required: !cfg!(target_os = "windows"),
                });
                Ok(())
            }
            Err(err) => {
                // Keep the pending update cached so the user can retry without re-checking.
                *guard = Some(update);
                Err(AppError::Updater(format!(
                    "Failed to download or verify the update: {err}"
                )))
            }
        }
    }
}

/// Restarts Paperpuff to finish applying an installed update.
pub fn restart_to_apply_update(app: &AppHandle) -> ! {
    app.restart()
}

/// Opens either the matched GitHub installer download or the official release page
/// in the system browser. Never accepts arbitrary URLs from the UI.
pub fn open_update_link(app: &AppHandle, target: UpdateOpenTarget) -> AppResult<()> {
    let state = app.state::<UpdaterRuntimeState>();
    let url = state.resolve_open_url(target);
    let verified = validate_official_release_url(&url)
        .unwrap_or_else(|| GITHUB_RELEASES_PAGE_URL.to_string());

    open::that_detached(&verified)
        .map_err(|e| AppError::Updater(format!("Could not open download link in browser: {e}")))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_release_payload(tag: &str) -> GithubLatestReleaseResponse {
        GithubLatestReleaseResponse {
            tag_name: Some(tag.to_string()),
            name: Some(format!("Paperpuff {tag}")),
            body: Some("## What's New\n- Faster CV tailoring\n- Auto-update support".to_string()),
            html_url: Some(format!(
                "https://github.com/vmiguellima/paperpuff/releases/tag/{tag}"
            )),
            published_at: Some("2026-12-18T10:00:00Z".to_string()),
            draft: false,
            prerelease: false,
            assets: vec![
                GithubReleaseAsset {
                    name: "Paperpuff_0.6.0_aarch64.dmg".into(),
                    browser_download_url: "https://github.com/vmiguellima/paperpuff/releases/download/v0.6.0/Paperpuff_0.6.0_aarch64.dmg".into(),
                    size: Some(14_000_000),
                },
                GithubReleaseAsset {
                    name: "Paperpuff_0.6.0_x64-setup.exe".into(),
                    browser_download_url: "https://github.com/vmiguellima/paperpuff/releases/download/v0.6.0/Paperpuff_0.6.0_x64-setup.exe".into(),
                    size: Some(11_000_000),
                },
            ],
        }
    }

    #[test]
    fn github_fallback_detects_newer_release_and_matches_platform_installer() {
        let result = build_github_check_result(
            "0.5.0",
            sample_release_payload("v0.6.0"),
            "macos",
            "aarch64",
            "2026-12-18T12:00:00Z".into(),
        );

        assert_eq!(result.status, UpdateCheckStatus::UpdateAvailable);
        assert_eq!(result.latest_version.as_deref(), Some("0.6.0"));
        assert_eq!(result.source, Some(UpdateSource::GithubReleases));
        assert!(!result.can_auto_install);
        assert_eq!(
            result.matched_asset.as_ref().map(|a| a.file_name.as_str()),
            Some("Paperpuff_0.6.0_aarch64.dmg")
        );
        assert_eq!(
            result.release_page_url,
            "https://github.com/vmiguellima/paperpuff/releases/tag/v0.6.0"
        );
    }

    #[test]
    fn github_fallback_reports_up_to_date_when_running_same_or_newer_version() {
        let same = build_github_check_result(
            "0.6.0",
            sample_release_payload("v0.6.0"),
            "windows",
            "x86_64",
            "2026-12-18T12:00:00Z".into(),
        );
        assert_eq!(same.status, UpdateCheckStatus::UpToDate);
        assert!(same.matched_asset.is_none());

        let newer_local = build_github_check_result(
            "0.7.0",
            sample_release_payload("v0.6.0"),
            "windows",
            "x86_64",
            "2026-12-18T12:00:00Z".into(),
        );
        assert_eq!(newer_local.status, UpdateCheckStatus::UpToDate);
    }

    #[test]
    fn github_fallback_ignores_drafts_prereleases_and_untrusted_urls() {
        let mut prerelease = sample_release_payload("v0.7.0-rc.1");
        prerelease.prerelease = true;
        let res = build_github_check_result(
            "0.5.0",
            prerelease,
            "macos",
            "aarch64",
            "2026-12-18T12:00:00Z".into(),
        );
        assert_eq!(res.status, UpdateCheckStatus::UpToDate);

        let mut spoofed = sample_release_payload("v0.6.0");
        spoofed.html_url = Some("https://phishing.example.com/fake".into());
        spoofed.assets[0].browser_download_url = "https://phishing.example.com/evil.dmg".into();
        let res = build_github_check_result(
            "0.5.0",
            spoofed,
            "macos",
            "aarch64",
            "2026-12-18T12:00:00Z".into(),
        );
        assert_eq!(res.status, UpdateCheckStatus::UpdateAvailable);
        assert_eq!(
            res.release_page_url,
            "https://github.com/vmiguellima/paperpuff/releases/tag/v0.6.0"
        );
        assert!(res.matched_asset.is_none());
    }

    #[test]
    fn cached_release_links_enforce_official_github_prefix() {
        let state = UpdaterRuntimeState::default();
        state.set_links(
            "https://evil.example.com/bad".into(),
            Some("https://evil.example.com/installer.dmg".into()),
        );
        assert_eq!(
            state.resolve_open_url(UpdateOpenTarget::ReleasePage),
            GITHUB_RELEASES_PAGE_URL
        );
        assert_eq!(
            state.resolve_open_url(UpdateOpenTarget::Installer),
            GITHUB_RELEASES_PAGE_URL
        );

        state.set_links(
            "https://github.com/vmiguellima/paperpuff/releases/tag/v0.6.0".into(),
            Some(
                "https://github.com/vmiguellima/paperpuff/releases/download/v0.6.0/Paperpuff_0.6.0_aarch64.dmg"
                    .into(),
            ),
        );
        assert_eq!(
            state.resolve_open_url(UpdateOpenTarget::Installer),
            "https://github.com/vmiguellima/paperpuff/releases/download/v0.6.0/Paperpuff_0.6.0_aarch64.dmg"
        );
        assert_eq!(
            state.resolve_open_url(UpdateOpenTarget::ReleasePage),
            "https://github.com/vmiguellima/paperpuff/releases/tag/v0.6.0"
        );
    }
}
