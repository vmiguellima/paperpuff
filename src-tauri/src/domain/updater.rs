use std::cmp::Ordering;

use serde::{Deserialize, Serialize};
use url::Url;

pub const GITHUB_REPO_OWNER: &str = "vmiguellima";
pub const GITHUB_REPO_NAME: &str = "paperpuff";
pub const GITHUB_RELEASES_PAGE_URL: &str =
    "https://github.com/vmiguellima/paperpuff/releases/latest";
pub const GITHUB_LATEST_RELEASE_API_URL: &str =
    "https://api.github.com/repos/vmiguellima/paperpuff/releases/latest";
pub const UPDATER_LATEST_JSON_URL: &str =
    "https://github.com/vmiguellima/paperpuff/releases/latest/download/latest.json";

/// Runtime application version and updater capability metadata.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct AppVersionInfo {
    pub current_version: String,
    pub platform: String,
    pub arch: String,
    pub native_updater_configured: bool,
}

/// Source that detected an available update.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum UpdateSource {
    /// Verified signed update via `tauri-plugin-updater` (`latest.json`).
    TauriUpdater,
    /// Fallback metadata check via the public GitHub Releases API.
    GithubReleases,
}

/// High-level outcome of checking for updates.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum UpdateCheckStatus {
    UpdateAvailable,
    UpToDate,
    Error,
}

/// OS/architecture-matched installer asset from a GitHub Release.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct UpdateAssetInfo {
    pub file_name: String,
    pub download_url: String,
    pub size_bytes: Option<u64>,
}

/// Structured update check result returned to the frontend.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct UpdateCheckResult {
    pub status: UpdateCheckStatus,
    pub current_version: String,
    pub latest_version: Option<String>,
    pub release_name: Option<String>,
    pub release_notes: Option<String>,
    pub published_at: Option<String>,
    pub release_page_url: String,
    pub source: Option<UpdateSource>,
    pub can_auto_install: bool,
    pub matched_asset: Option<UpdateAssetInfo>,
    pub checked_at: String,
    pub message: Option<String>,
}

/// Streaming progress event emitted while downloading & installing a signed update.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(tag = "event", content = "data", rename_all = "camelCase")]
pub enum UpdateDownloadEvent {
    #[serde(rename_all = "camelCase")]
    Started { content_length: Option<u64> },
    #[serde(rename_all = "camelCase")]
    Progress {
        chunk_length: usize,
        downloaded_bytes: u64,
        content_length: Option<u64>,
    },
    Installing,
    #[serde(rename_all = "camelCase")]
    Finished { restart_required: bool },
}

/// Which verified GitHub Release link to open in the system browser.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum UpdateOpenTarget {
    Installer,
    ReleasePage,
}

/// Minimal SemVer 2.0.0 representation supporting comparison with pre-release precedence.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SemVer {
    pub major: u64,
    pub minor: u64,
    pub patch: u64,
    pub pre_release: Vec<PreReleaseIdent>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum PreReleaseIdent {
    Numeric(u64),
    AlphaNumeric(String),
}

impl Ord for PreReleaseIdent {
    fn cmp(&self, other: &Self) -> Ordering {
        match (self, other) {
            (Self::Numeric(a), Self::Numeric(b)) => a.cmp(b),
            // SemVer 2.0.0: numeric identifiers always have lower precedence than non-numeric.
            (Self::Numeric(_), Self::AlphaNumeric(_)) => Ordering::Less,
            (Self::AlphaNumeric(_), Self::Numeric(_)) => Ordering::Greater,
            (Self::AlphaNumeric(a), Self::AlphaNumeric(b)) => a.cmp(b),
        }
    }
}

impl PartialOrd for PreReleaseIdent {
    fn partial_cmp(&self, other: &Self) -> Option<Ordering> {
        Some(self.cmp(other))
    }
}

impl Ord for SemVer {
    fn cmp(&self, other: &Self) -> Ordering {
        (self.major, self.minor, self.patch)
            .cmp(&(other.major, other.minor, other.patch))
            .then_with(|| match (self.pre_release.is_empty(), other.pre_release.is_empty()) {
                (true, true) => Ordering::Equal,
                // A normal release has higher precedence than a pre-release of the same version.
                (true, false) => Ordering::Greater,
                (false, true) => Ordering::Less,
                (false, false) => self.pre_release.cmp(&other.pre_release),
            })
    }
}

impl PartialOrd for SemVer {
    fn partial_cmp(&self, other: &Self) -> Option<Ordering> {
        Some(self.cmp(other))
    }
}

/// Strips a leading `v` or `V` and surrounding whitespace from a version/tag string.
pub fn normalize_version_tag(raw: &str) -> String {
    raw.trim()
        .strip_prefix('v')
        .or_else(|| raw.trim().strip_prefix('V'))
        .unwrap_or_else(|| raw.trim())
        .to_string()
}

/// Parses a semantic version string (e.g. `"v0.5.0"`, `"0.5.1-beta.1+build.4"`).
pub fn parse_semver(raw: &str) -> Option<SemVer> {
    let normalized = normalize_version_tag(raw);
    if normalized.is_empty() {
        return None;
    }

    // Ignore build metadata after `+` per SemVer 2.0.0 precedence rules.
    let without_build = normalized.split('+').next()?.trim();
    let (core, pre_str) = match without_build.split_once('-') {
        Some((c, p)) => (c, Some(p)),
        None => (without_build, None),
    };

    let mut parts = core.split('.');
    let major = parts.next()?.parse::<u64>().ok()?;
    let minor = parts.next()?.parse::<u64>().ok()?;
    let patch = match parts.next() {
        Some(p) => p.parse::<u64>().ok()?,
        None => 0,
    };
    if parts.next().is_some() {
        return None;
    }

    let mut pre_release = Vec::new();
    if let Some(pre) = pre_str {
        if pre.is_empty() {
            return None;
        }
        for segment in pre.split('.') {
            if segment.is_empty() {
                return None;
            }
            if let Ok(num) = segment.parse::<u64>() {
                pre_release.push(PreReleaseIdent::Numeric(num));
            } else {
                pre_release.push(PreReleaseIdent::AlphaNumeric(segment.to_string()));
            }
        }
    }

    Some(SemVer {
        major,
        minor,
        patch,
        pre_release,
    })
}

/// Returns `true` strictly when `candidate` is a newer semantic version than `current`.
pub fn is_newer_version(current: &str, candidate: &str) -> bool {
    match (parse_semver(current), parse_semver(candidate)) {
        (Some(cur), Some(cand)) => cand > cur,
        _ => false,
    }
}

/// Validates that a URL is an official Paperpuff GitHub Releases HTTPS URL.
/// Prevents opening arbitrary or untrusted URLs in the user's browser.
pub fn validate_official_release_url(raw: &str) -> Option<String> {
    let parsed = Url::parse(raw.trim()).ok()?;
    if parsed.scheme() != "https" {
        return None;
    }
    let host = parsed.host_str()?.to_ascii_lowercase();
    if host != "github.com" {
        return None;
    }
    let expected_prefix = format!("/{GITHUB_REPO_OWNER}/{GITHUB_REPO_NAME}/releases/");
    if !parsed
        .path()
        .to_ascii_lowercase()
        .starts_with(&expected_prefix)
    {
        return None;
    }
    Some(parsed.to_string())
}

/// Builds the official GitHub Release tag page URL for a normalized version string.
pub fn release_tag_url(version: &str) -> String {
    let normalized = normalize_version_tag(version);
    if normalized.is_empty() {
        return GITHUB_RELEASES_PAGE_URL.to_string();
    }
    format!(
        "https://github.com/{GITHUB_REPO_OWNER}/{GITHUB_REPO_NAME}/releases/tag/v{normalized}"
    )
}

/// Raw GitHub Release asset metadata used for platform matching.
#[derive(Debug, Clone, Deserialize)]
pub struct GithubReleaseAsset {
    pub name: String,
    pub browser_download_url: String,
    pub size: Option<u64>,
}

/// Selects the best installer asset from a GitHub Release for the given `(os, arch)` pair.
pub fn pick_asset_for_platform(
    assets: &[GithubReleaseAsset],
    os: &str,
    arch: &str,
) -> Option<UpdateAssetInfo> {
    let to_info = |asset: &GithubReleaseAsset| -> Option<UpdateAssetInfo> {
        let verified_url = validate_official_release_url(&asset.browser_download_url)?;
        Some(UpdateAssetInfo {
            file_name: asset.name.clone(),
            download_url: verified_url,
            size_bytes: asset.size,
        })
    };

    let lower = |name: &str| name.to_ascii_lowercase();
    let is_intel_name = |name: &str| {
        let n = lower(name);
        n.contains("x64") || n.contains("x86_64") || n.contains("intel") || n.contains("amd64")
    };
    let is_arm_name = |name: &str| {
        let n = lower(name);
        n.contains("aarch64") || n.contains("arm64")
    };
    let is_universal_name = |name: &str| lower(name).contains("universal");

    match os {
        "macos" => {
            let dmgs: Vec<&GithubReleaseAsset> = assets
                .iter()
                .filter(|a| lower(&a.name).ends_with(".dmg"))
                .collect();
            let chosen = match arch {
                "aarch64" => dmgs
                    .iter()
                    .copied()
                    .find(|a| is_arm_name(&a.name) || is_universal_name(&a.name))
                    .or_else(|| dmgs.iter().copied().find(|a| !is_intel_name(&a.name))),
                "x86_64" => dmgs
                    .iter()
                    .copied()
                    .find(|a| is_intel_name(&a.name))
                    .or_else(|| dmgs.iter().copied().find(|a| is_universal_name(&a.name))),
                _ => dmgs.first().copied(),
            };
            chosen.and_then(to_info)
        }
        "windows" => {
            let chosen = if arch == "aarch64" {
                assets
                    .iter()
                    .find(|a| lower(&a.name).ends_with(".exe") && is_arm_name(&a.name))
                    .or_else(|| {
                        assets
                            .iter()
                            .find(|a| lower(&a.name).ends_with(".msi") && is_arm_name(&a.name))
                    })
                    .or_else(|| {
                        assets
                            .iter()
                            .find(|a| lower(&a.name).ends_with("-setup.exe"))
                    })
                    .or_else(|| assets.iter().find(|a| lower(&a.name).ends_with(".exe")))
                    .or_else(|| assets.iter().find(|a| lower(&a.name).ends_with(".msi")))
            } else {
                assets
                    .iter()
                    .find(|a| lower(&a.name).ends_with("-setup.exe"))
                    .or_else(|| assets.iter().find(|a| lower(&a.name).ends_with(".exe")))
                    .or_else(|| assets.iter().find(|a| lower(&a.name).ends_with(".msi")))
            };
            chosen.and_then(to_info)
        }
        "linux" => {
            let matches_arch = |name: &str| match arch {
                "aarch64" => is_arm_name(name),
                "x86_64" => is_intel_name(name),
                _ => true,
            };
            let chosen = assets
                .iter()
                .find(|a| lower(&a.name).ends_with(".appimage") && matches_arch(&a.name))
                .or_else(|| {
                    assets
                        .iter()
                        .find(|a| lower(&a.name).ends_with(".deb") && matches_arch(&a.name))
                })
                .or_else(|| {
                    assets
                        .iter()
                        .find(|a| lower(&a.name).ends_with(".rpm") && matches_arch(&a.name))
                })
                .or_else(|| {
                    assets
                        .iter()
                        .find(|a| lower(&a.name).ends_with(".appimage"))
                });
            chosen.and_then(to_info)
        }
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn semver_compares_numeric_segments_and_prereleases_accurately() {
        assert!(is_newer_version("0.4.1", "v0.5.0"));
        assert!(is_newer_version("0.4.1", "0.10.0"));
        assert!(is_newer_version("0.5.0-beta.1", "0.5.0"));
        assert!(is_newer_version("0.5.0-alpha.2", "0.5.0-beta.1"));
        assert!(is_newer_version("0.5.0-rc.2", "0.5.0-rc.10"));
        assert!(!is_newer_version("0.5.0", "v0.5.0"));
        assert!(!is_newer_version("0.5.0", "0.4.9"));
        assert!(!is_newer_version("0.5.0", "0.5.0-rc.1"));
        assert!(!is_newer_version("0.5.0", "0.5.0+build.99"));
        assert!(!is_newer_version("0.5.0", "invalid-tag"));
    }

    #[test]
    fn validates_only_official_github_release_https_urls() {
        assert_eq!(
            validate_official_release_url(
                "https://github.com/vmiguellima/paperpuff/releases/download/v0.5.0/Paperpuff_0.5.0_aarch64.dmg"
            )
            .as_deref(),
            Some("https://github.com/vmiguellima/paperpuff/releases/download/v0.5.0/Paperpuff_0.5.0_aarch64.dmg")
        );
        assert!(validate_official_release_url(
            "http://github.com/vmiguellima/paperpuff/releases/latest"
        )
        .is_none());
        assert!(validate_official_release_url(
            "https://evil.example.com/vmiguellima/paperpuff/releases/latest"
        )
        .is_none());
        assert!(validate_official_release_url(
            "https://github.com/otheruser/paperpuff/releases/latest"
        )
        .is_none());
        assert!(validate_official_release_url("javascript:alert(1)").is_none());
    }

    #[test]
    fn picks_matching_installer_asset_for_each_desktop_platform() {
        let assets = vec![
            GithubReleaseAsset {
                name: "Paperpuff_0.5.1_aarch64.dmg".into(),
                browser_download_url: "https://github.com/vmiguellima/paperpuff/releases/download/v0.5.1/Paperpuff_0.5.1_aarch64.dmg".into(),
                size: Some(12_345_678),
            },
            GithubReleaseAsset {
                name: "Paperpuff_0.5.1_x64.dmg".into(),
                browser_download_url: "https://github.com/vmiguellima/paperpuff/releases/download/v0.5.1/Paperpuff_0.5.1_x64.dmg".into(),
                size: Some(13_000_000),
            },
            GithubReleaseAsset {
                name: "Paperpuff_0.5.1_x64-setup.exe".into(),
                browser_download_url: "https://github.com/vmiguellima/paperpuff/releases/download/v0.5.1/Paperpuff_0.5.1_x64-setup.exe".into(),
                size: Some(9_500_000),
            },
            GithubReleaseAsset {
                name: "Paperpuff_0.5.1_x64_en-US.msi".into(),
                browser_download_url: "https://github.com/vmiguellima/paperpuff/releases/download/v0.5.1/Paperpuff_0.5.1_x64_en-US.msi".into(),
                size: Some(10_000_000),
            },
            GithubReleaseAsset {
                name: "Paperpuff.app.tar.gz".into(),
                browser_download_url: "https://github.com/vmiguellima/paperpuff/releases/download/v0.5.1/Paperpuff.app.tar.gz".into(),
                size: Some(11_000_000),
            },
        ];

        assert_eq!(
            pick_asset_for_platform(&assets, "macos", "aarch64")
                .unwrap()
                .file_name,
            "Paperpuff_0.5.1_aarch64.dmg"
        );
        assert_eq!(
            pick_asset_for_platform(&assets, "macos", "x86_64")
                .unwrap()
                .file_name,
            "Paperpuff_0.5.1_x64.dmg"
        );
        assert_eq!(
            pick_asset_for_platform(&assets, "windows", "x86_64")
                .unwrap()
                .file_name,
            "Paperpuff_0.5.1_x64-setup.exe"
        );
        assert!(pick_asset_for_platform(&assets, "linux", "x86_64").is_none());
    }
}
