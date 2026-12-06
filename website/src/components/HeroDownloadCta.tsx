"use client";

import { useLatestRelease, useVisitorOs } from "@/lib/useLatestRelease";

export function HeroDownloadCta() {
  const visitorOs = useVisitorOs();
  const release = useLatestRelease();

  const directAsset =
    visitorOs === "macos"
      ? release.macosApple ?? release.macosIntel
      : visitorOs === "windows"
        ? release.windows
        : null;

  const buttonLabel =
    visitorOs === "macos"
      ? "Download for macOS"
      : visitorOs === "windows"
        ? "Download for Windows"
        : "Download PaperPuff";

  return (
    <div className="hero-actions">
      <a
        className="button button-primary"
        href={directAsset ? directAsset.url : "#download"}
        {...(directAsset ? { download: directAsset.fileName } : {})}
      >
        <span>{buttonLabel}</span>
      </a>

      <a className="text-link" href="#showcase">
        See the app
      </a>

      {directAsset && (
        <a className="hero-alt-os-link" href="#download">
          {visitorOs === "macos" ? "Also available for Windows" : "Also available for macOS"}
        </a>
      )}
    </div>
  );
}
