"use client";

import { useEffect, useRef } from "react";
import { siteConfig } from "@/config/site";
import type { LatestReleaseInfo, ReleaseAssetInfo } from "@/lib/useLatestRelease";
import { BuyMeACoffeeButton } from "./BuyMeACoffeeButton";
import { GitHubIcon } from "./GitHubNavButton";

export type DownloadTargetId =
  | "macos-apple"
  | "macos-intel"
  | "macos-universal"
  | "windows-exe"
  | "windows-msi";

export interface ActiveDownload {
  target: DownloadTargetId;
  label: string;
  os: "macos" | "windows";
  asset: ReleaseAssetInfo;
  isDirect?: boolean;
}

interface DownloadThankYouModalProps {
  download: ActiveDownload | null;
  release: LatestReleaseInfo;
  onClose: () => void;
  onSwitchDownload: (next: ActiveDownload) => void;
}

function CheckIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

export function DownloadThankYouModal({
  download,
  release,
  onClose,
  onSwitchDownload,
}: DownloadThankYouModalProps) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!download) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 30);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
      previousFocusRef.current?.focus();
    };
  }, [download, onClose]);

  if (!download) return null;

  const isDirectDownload = download.isDirect !== false;

  const hasSeparateMacBuilds = Boolean(
    release.macosApple &&
      release.macosIntel &&
      release.macosIntel.url !== release.macosApple.url
  );

  const altMacOption: ActiveDownload | null =
    hasSeparateMacBuilds &&
    download.target === "macos-apple" &&
    release.macosIntel
      ? {
          target: "macos-intel",
          label: "macOS · Intel (x64)",
          os: "macos",
          asset: release.macosIntel,
          isDirect: true,
        }
      : hasSeparateMacBuilds &&
          download.target === "macos-intel" &&
          release.macosApple
        ? {
            target: "macos-apple",
            label: "macOS · Apple Silicon (M1–M4)",
            os: "macos",
            asset: release.macosApple,
            isDirect: true,
          }
        : null;

  return (
    <div
      className="thanks-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="thanks-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="download-thanks-title"
        aria-describedby="download-thanks-desc"
      >
        <div className="thanks-header">
          <button
            ref={closeButtonRef}
            type="button"
            className="thanks-close"
            onClick={onClose}
            aria-label="Close thank you dialog"
          >
            <CloseIcon />
          </button>

          <div className="thanks-header-content">
            <img
              src="/images/paperpuff-mascot.png"
              alt=""
              aria-hidden="true"
              className="thanks-mascot"
              width={78}
              height={77}
            />
            <div className="thanks-heading-group">
              <span className="thanks-status-pill">
                <CheckIcon />
                <span>
                  {isDirectDownload ? "Download started" : "Release page opened"}
                  {release.version ? ` · ${release.version}` : ""}
                </span>
              </span>
              <h2 id="download-thanks-title">
                Thanks for downloading PaperPuff!
              </h2>
              <p id="download-thanks-desc">
                Wishing you calmer job applications and great interviews ahead.
              </p>
            </div>
          </div>
        </div>

        <div className="thanks-body">
          {/* Active File Info + Retry Link */}
          <div className="thanks-file-card">
            <div className="thanks-file-meta">
              <span className="thanks-file-platform">
                {isDirectDownload
                  ? download.label
                  : `Look for this installer (${download.label})`}
              </span>
              <code className="thanks-file-name">
                {download.asset.fileName}
                {download.asset.sizeLabel
                  ? ` (${download.asset.sizeLabel})`
                  : ""}
              </code>
            </div>
            <a
              className="thanks-retry-link"
              href={download.asset.url}
              {...(isDirectDownload
                ? { download: download.asset.fileName }
                : { target: "_blank", rel: "noopener noreferrer" })}
            >
              {isDirectDownload ? "Download again" : "Open releases"}
            </a>
          </div>

          {/* 1-Click macOS Intel <-> Apple Silicon Safety Net */}
          {altMacOption && (
            <div className="thanks-arch-switch">
              <span>
                {download.target === "macos-apple"
                  ? "Using an Intel Mac instead?"
                  : "Using an Apple Silicon Mac (M1–M4) instead?"}
              </span>
              <a
                className="thanks-arch-switch-link"
                href={altMacOption.asset.url}
                download={altMacOption.asset.fileName}
                onClick={() => onSwitchDownload(altMacOption)}
              >
                {download.target === "macos-apple"
                  ? "Download Intel Mac (.dmg)"
                  : "Download Apple Silicon (.dmg)"}
                {altMacOption.asset.sizeLabel
                  ? ` (${altMacOption.asset.sizeLabel})`
                  : ""}
              </a>
            </div>
          )}

          {/* Quick Install Steps */}
          <div className="thanks-steps">
            <p className="thanks-steps-title">Quick install</p>
            {download.os === "macos" ? (
              <ol className="thanks-step-list">
                <li>
                  <span className="thanks-step-num" aria-hidden="true">
                    1
                  </span>
                  <span>
                    Open the downloaded <code>.dmg</code> and drag{" "}
                    <strong>PaperPuff</strong> into{" "}
                    <strong>Applications</strong>.
                  </span>
                </li>
                <li>
                  <span className="thanks-step-num" aria-hidden="true">
                    2
                  </span>
                  <span>
                    Launch PaperPuff. If macOS shows an early-preview developer
                    alert, right-click <strong>Paperpuff.app</strong> and choose{" "}
                    <strong>Open</strong> once.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="thanks-step-list">
                <li>
                  <span className="thanks-step-num" aria-hidden="true">
                    1
                  </span>
                  <span>
                    Run the downloaded installer. If Windows SmartScreen
                    appears, click <strong>More info → Run anyway</strong>.
                  </span>
                </li>
                <li>
                  <span className="thanks-step-num" aria-hidden="true">
                    2
                  </span>
                  <span>
                    Open <strong>PaperPuff</strong> from your Start menu and
                    import an existing CV to prefill your profile.
                  </span>
                </li>
              </ol>
            )}
          </div>

          {/* Indie Open-Source Support Strip */}
          <div className="thanks-support">
            <p>
              PaperPuff is free, open source, and has no subscriptions. If it
              helps your job hunt:
            </p>
            <div className="thanks-support-actions">
              <BuyMeACoffeeButton variant="compact" label="Buy me a coffee" />
              <a
                className="thanks-github-btn"
                href={siteConfig.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <GitHubIcon size={16} />
                <span>Star on GitHub</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
