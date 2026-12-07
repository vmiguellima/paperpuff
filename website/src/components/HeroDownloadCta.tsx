"use client";

import { useDownloadContext } from "./DownloadProvider";
import type { ActiveDownload } from "./DownloadThankYouModal";

export function HeroDownloadCta() {
  const { visitorOs, macArch, release, notifyDownloadStarted } =
    useDownloadContext();

  const hasSeparateMacBuilds = Boolean(
    release.macosApple &&
      release.macosIntel &&
      release.macosIntel.url !== release.macosApple.url
  );

  const macPrimaryIsUniversal = Boolean(
    release.macosApple &&
      !hasSeparateMacBuilds &&
      /universal/i.test(
        `${release.macosApple.fileName} ${release.macosApple.url}`
      )
  );

  const preferIntelMac =
    visitorOs === "macos" && macArch === "intel" && Boolean(release.macosIntel);

  let directDownload: ActiveDownload | null = null;
  let buttonLabel = "Download PaperPuff";
  let buttonChip: string | null = null;

  if (visitorOs === "macos") {
    if (preferIntelMac && release.macosIntel) {
      directDownload = {
        target: "macos-intel",
        label: "macOS · Intel (x64)",
        os: "macos",
        asset: release.macosIntel,
      };
      buttonLabel = "Download for Intel Mac";
      buttonChip = "x64";
    } else if (macPrimaryIsUniversal && release.macosApple) {
      directDownload = {
        target: "macos-universal",
        label: "macOS · Universal",
        os: "macos",
        asset: release.macosApple,
      };
      buttonLabel = "Download for macOS";
    } else if (release.macosApple) {
      directDownload = {
        target: "macos-apple",
        label: "macOS · Apple Silicon (M1–M4)",
        os: "macos",
        asset: release.macosApple,
      };
      buttonLabel = "Download for Apple Silicon";
      buttonChip = "M1–M4";
    } else if (release.macosIntel) {
      directDownload = {
        target: "macos-intel",
        label: "macOS · Intel (x64)",
        os: "macos",
        asset: release.macosIntel,
      };
      buttonLabel = "Download for Intel Mac";
      buttonChip = "x64";
    } else {
      buttonLabel = "Download for macOS";
    }
  } else if (visitorOs === "windows") {
    if (release.windows) {
      directDownload = {
        target: "windows-exe",
        label: "Windows · 64-bit",
        os: "windows",
        asset: release.windows,
      };
    }
    buttonLabel = "Download for Windows";
  }

  const alternateMacDownload: ActiveDownload | null =
    visitorOs === "macos" && hasSeparateMacBuilds
      ? preferIntelMac && release.macosApple
        ? {
            target: "macos-apple",
            label: "macOS · Apple Silicon (M1–M4)",
            os: "macos",
            asset: release.macosApple,
          }
        : release.macosIntel
          ? {
              target: "macos-intel",
              label: "macOS · Intel (x64)",
              os: "macos",
              asset: release.macosIntel,
            }
          : null
      : null;

  return (
    <div className="hero-actions">
      <a
        className="button button-primary"
        href={directDownload ? directDownload.asset.url : "#download"}
        {...(directDownload
          ? {
              download: directDownload.asset.fileName,
              onClick: () => notifyDownloadStarted(directDownload),
            }
          : {})}
      >
        <span>{buttonLabel}</span>
        {buttonChip && <span className="hero-btn-arch">{buttonChip}</span>}
      </a>

      <a className="text-link" href="#showcase">
        See the app
      </a>

      <div className="hero-alt-links">
        {visitorOs === "macos" && alternateMacDownload ? (
          <>
            <span>
              {preferIntelMac ? "Apple Silicon Mac?" : "Intel Mac?"}{" "}
              <a
                className="hero-alt-inline-link hero-alt-inline-strong"
                href={alternateMacDownload.asset.url}
                download={alternateMacDownload.asset.fileName}
                onClick={() => notifyDownloadStarted(alternateMacDownload)}
              >
                {preferIntelMac
                  ? "Download Apple Silicon (.dmg)"
                  : "Download Intel (.dmg)"}
              </a>
            </span>
            <span className="hero-alt-sep" aria-hidden="true">
              ·
            </span>
            <a className="hero-alt-inline-link" href="#download">
              Also for Windows
            </a>
          </>
        ) : visitorOs === "macos" ? (
          <a className="hero-alt-inline-link" href="#download">
            Apple Silicon &amp; Intel · Also for Windows
          </a>
        ) : visitorOs === "windows" ? (
          <a className="hero-alt-inline-link" href="#download">
            Also for macOS (Apple Silicon &amp; Intel)
          </a>
        ) : (
          <a className="hero-alt-inline-link" href="#download">
            macOS (Apple Silicon &amp; Intel) &amp; Windows
          </a>
        )}
      </div>
    </div>
  );
}
