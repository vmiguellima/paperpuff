import { Fragment, type ReactNode } from "react";
import {
  IconCheckCircle,
  IconDownload,
  IconExternalLink,
  IconRefresh,
  IconShield,
} from "../../components/Icons";
import { Modal } from "../../components/Modal";
import type { UpdateCheckResult } from "../../types/domain";
import {
  computeDownloadPercent,
  formatBytes,
  type UpdateDownloadProgress,
} from "./useAppUpdater";

interface UpdateModalProps {
  open: boolean;
  checkResult: UpdateCheckResult | null;
  installing: boolean;
  downloadProgress: UpdateDownloadProgress | null;
  installError: string | null;
  restartReady: boolean;
  onClose: () => void;
  onInstall: () => void;
  onRestart: () => void;
  onOpenInstaller: () => void;
  onOpenReleasePage: () => void;
  onSkipVersion: () => void;
}

function formatReleaseDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/**
 * Safely renders inline **bold** and `code` spans without HTML injection.
 */
function renderInlineMarkdown(text: string): ReactNode {
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  const parts = text.split(tokenRegex);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return <code key={idx}>{part.slice(1, -1)}</code>;
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

function ReleaseNotesView({ notes }: { notes: string }) {
  const lines = notes.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let bulletBuffer: string[] = [];

  const flushBullets = (keyPrefix: string) => {
    if (bulletBuffer.length === 0) return;
    blocks.push(
      <ul key={`list-${keyPrefix}`} className="update-notes-list">
        {bulletBuffer.map((item, idx) => (
          <li key={idx}>{renderInlineMarkdown(item)}</li>
        ))}
      </ul>
    );
    bulletBuffer = [];
  };

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushBullets(`gap-${idx}`);
      return;
    }

    const bulletMatch = trimmed.match(/^[-*•]\s+(.*)$/);
    if (bulletMatch) {
      bulletBuffer.push(bulletMatch[1]);
      return;
    }

    flushBullets(`line-${idx}`);

    const headingMatch = trimmed.match(/^#{1,4}\s+(.*)$/);
    if (headingMatch) {
      blocks.push(
        <h4 key={`h-${idx}`} className="update-notes-heading">
          {renderInlineMarkdown(headingMatch[1])}
        </h4>
      );
      return;
    }

    blocks.push(
      <p key={`p-${idx}`} className="update-notes-paragraph">
        {renderInlineMarkdown(trimmed)}
      </p>
    );
  });

  flushBullets("end");

  return <div className="update-notes-body">{blocks}</div>;
}

export function UpdateModal({
  open,
  checkResult,
  installing,
  downloadProgress,
  installError,
  restartReady,
  onClose,
  onInstall,
  onRestart,
  onOpenInstaller,
  onOpenReleasePage,
  onSkipVersion,
}: UpdateModalProps) {
  if (!checkResult || !checkResult.latestVersion) {
    return null;
  }

  const latestVersion = checkResult.latestVersion;
  const publishedLabel = formatReleaseDate(checkResult.publishedAt);
  const canAutoInstall = checkResult.canAutoInstall;
  const percent = downloadProgress
    ? computeDownloadPercent(
        downloadProgress.downloadedBytes,
        downloadProgress.contentLength
      )
    : null;
  const assetSizeLabel = formatBytes(checkResult.matchedAsset?.sizeBytes);

  return (
    <Modal
      open={open}
      title={checkResult.releaseName || `Paperpuff v${latestVersion}`}
      onClose={onClose}
      footer={
        <div className="update-modal-footer">
          <div className="update-modal-footer-left">
            {!installing && !restartReady && (
              <button
                type="button"
                id="update-modal-skip-btn"
                className="btn btn-ghost btn-sm"
                onClick={onSkipVersion}
              >
                Skip v{latestVersion}
              </button>
            )}
          </div>
          <div className="update-modal-footer-right">
            <button
              type="button"
              className="btn"
              onClick={onOpenReleasePage}
            >
              <IconExternalLink size={14} />
              View on GitHub
            </button>

            {restartReady ? (
              <button
                type="button"
                id="update-modal-restart-btn"
                className="btn btn-primary"
                onClick={onRestart}
              >
                <IconRefresh size={14} />
                Restart Paperpuff
              </button>
            ) : canAutoInstall ? (
              <button
                type="button"
                id="update-modal-install-btn"
                className="btn btn-primary"
                disabled={installing}
                onClick={onInstall}
              >
                <IconDownload size={14} />
                {installing ? "Updating…" : "Download & install"}
              </button>
            ) : (
              <button
                type="button"
                id="update-modal-download-btn"
                className="btn btn-primary"
                onClick={onOpenInstaller}
              >
                <IconDownload size={14} />
                {checkResult.matchedAsset
                  ? `Download installer${assetSizeLabel ? ` (${assetSizeLabel})` : ""}`
                  : "Download from GitHub"}
              </button>
            )}
          </div>
        </div>
      }
    >
      <div className="section-stack">
        <div className="update-version-meta">
          <span className="update-version-badge">
            v{checkResult.currentVersion} → v{latestVersion}
          </span>
          {publishedLabel && (
            <span className="text-muted">Released {publishedLabel}</span>
          )}
          <span
            className={`auth-method-pill ${canAutoInstall ? "connected" : ""}`}
          >
            <IconShield size={12} />
            {canAutoInstall
              ? "Cryptographically signed update"
              : "Official GitHub Release"}
          </span>
        </div>

        {restartReady && (
          <div className="notice notice-success" role="status">
            <div className="row-inline">
              <IconCheckCircle size={15} />
              <strong>Update installed successfully.</strong>
            </div>
            <span>
              Restart Paperpuff now to launch v{latestVersion}. Your profile, applications, and templates are preserved locally.
            </span>
          </div>
        )}

        {installing && downloadProgress && (
          <div className="notice" role="status">
            <div className="row-between">
              <strong>
                {downloadProgress.stage === "installing"
                  ? "Verifying signature & installing update…"
                  : "Downloading signed update package…"}
              </strong>
              {downloadProgress.stage === "downloading" && (
                <span className="text-muted">
                  {percent !== null
                    ? `${percent}%`
                    : formatBytes(downloadProgress.downloadedBytes) || "Starting…"}
                  {downloadProgress.contentLength
                    ? ` · ${formatBytes(downloadProgress.downloadedBytes)} / ${formatBytes(downloadProgress.contentLength)}`
                    : ""}
                </span>
              )}
            </div>
            <div
              className="update-progress-track"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={
                downloadProgress.stage === "installing" ? 100 : (percent ?? undefined)
              }
            >
              <div
                className={`update-progress-fill ${
                  downloadProgress.stage === "installing" || percent === null
                    ? "indeterminate"
                    : ""
                }`}
                style={
                  percent !== null && downloadProgress.stage === "downloading"
                    ? { width: `${percent}%` }
                    : undefined
                }
              />
            </div>
          </div>
        )}

        {installError && (
          <div className="notice notice-error" role="alert">
            <strong>In-app update failed</strong>
            <span>{installError}</span>
            <span className="field-hint">
              You can retry or download the official installer directly from GitHub Releases.
            </span>
          </div>
        )}

        {!canAutoInstall && checkResult.matchedAsset && (
          <div className="notice">
            <strong>Matched installer for your computer</strong>
            <span className="mono" style={{ fontSize: 12.5 }}>
              {checkResult.matchedAsset.fileName}
              {assetSizeLabel ? ` (${assetSizeLabel})` : ""}
            </span>
            <span className="field-hint">
              Clicking download opens the official GitHub Release link in your browser. Your local encrypted database and settings remain intact when upgrading.
            </span>
          </div>
        )}

        <div>
          <h3 className="update-notes-title">Release notes</h3>
          {checkResult.releaseNotes ? (
            <ReleaseNotesView notes={checkResult.releaseNotes} />
          ) : (
            <p className="text-muted">
              See the GitHub Release page for the full changelog for v{latestVersion}.
            </p>
          )}
        </div>
      </div>
    </Modal>
  );
}
