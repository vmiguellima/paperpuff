import {
  IconArrowUpCircle,
  IconCheckCircle,
  IconDownload,
  IconExternalLink,
  IconRefresh,
  IconX,
} from "../../components/Icons";
import type { UpdateCheckResult } from "../../types/domain";
import {
  computeDownloadPercent,
  formatBytes,
  type UpdateDownloadProgress,
} from "./useAppUpdater";

interface UpdateBannerProps {
  checkResult: UpdateCheckResult | null;
  installing: boolean;
  downloadProgress: UpdateDownloadProgress | null;
  restartReady: boolean;
  onInstall: () => void;
  onRestart: () => void;
  onOpenDownload: () => void;
  onOpenDetails: () => void;
  onDismiss: () => void;
}

export function UpdateBanner({
  checkResult,
  installing,
  downloadProgress,
  restartReady,
  onInstall,
  onRestart,
  onOpenDownload,
  onOpenDetails,
  onDismiss,
}: UpdateBannerProps) {
  const latestVersion = checkResult?.latestVersion;
  const canAutoInstall = Boolean(checkResult?.canAutoInstall);
  const percent = downloadProgress
    ? computeDownloadPercent(
        downloadProgress.downloadedBytes,
        downloadProgress.contentLength
      )
    : null;

  return (
    <div
      className={`update-banner no-print ${restartReady ? "update-banner-ready" : ""}`}
      role="status"
      aria-live="polite"
    >
      <div className="update-banner-lead">
        <span className="update-banner-icon" aria-hidden="true">
          {restartReady ? (
            <IconCheckCircle size={16} />
          ) : (
            <IconArrowUpCircle size={16} />
          )}
        </span>

        {restartReady ? (
          <div className="update-banner-copy">
            <strong>
              Paperpuff {latestVersion ? `v${latestVersion}` : "update"} is installed
            </strong>
            <span>Restart Paperpuff to finish applying the update.</span>
          </div>
        ) : installing ? (
          <div className="update-banner-copy update-banner-progress-wrap">
            <div className="update-banner-progress-header">
              <strong>
                {downloadProgress?.stage === "installing"
                  ? `Installing Paperpuff v${latestVersion ?? ""}…`
                  : `Downloading Paperpuff v${latestVersion ?? ""}…`}
              </strong>
              {downloadProgress?.stage === "downloading" && (
                <span className="text-muted">
                  {percent !== null
                    ? `${percent}%`
                    : formatBytes(downloadProgress.downloadedBytes) || "Starting…"}
                  {downloadProgress.contentLength
                    ? ` (${formatBytes(downloadProgress.downloadedBytes)} / ${formatBytes(downloadProgress.contentLength)})`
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
                downloadProgress?.stage === "installing" ? 100 : (percent ?? undefined)
              }
            >
              <div
                className={`update-progress-fill ${
                  downloadProgress?.stage === "installing" || percent === null
                    ? "indeterminate"
                    : ""
                }`}
                style={
                  percent !== null && downloadProgress?.stage === "downloading"
                    ? { width: `${percent}%` }
                    : undefined
                }
              />
            </div>
          </div>
        ) : (
          <div className="update-banner-copy">
            <strong>
              Paperpuff v{latestVersion} is available
            </strong>
            <span>
              {canAutoInstall
                ? `You are on v${checkResult?.currentVersion}. Verified update ready to install.`
                : checkResult?.matchedAsset
                  ? `You are on v${checkResult.currentVersion}. Direct installer (${checkResult.matchedAsset.fileName}) ready.`
                  : `You are on v${checkResult?.currentVersion}. Download the latest release from GitHub.`}
            </span>
          </div>
        )}
      </div>

      <div className="update-banner-actions">
        {restartReady ? (
          <>
            <button
              type="button"
              id="update-banner-restart-btn"
              className="btn btn-primary btn-sm"
              onClick={onRestart}
            >
              <IconRefresh size={13} />
              Restart now
            </button>
          </>
        ) : installing ? (
          <button
            type="button"
            className="btn btn-sm"
            onClick={onOpenDetails}
          >
            Details
          </button>
        ) : (
          <>
            {canAutoInstall ? (
              <button
                type="button"
                id="update-banner-install-btn"
                className="btn btn-primary btn-sm"
                onClick={onInstall}
              >
                <IconDownload size={13} />
                Install &amp; update
              </button>
            ) : (
              <button
                type="button"
                id="update-banner-download-btn"
                className="btn btn-primary btn-sm"
                onClick={onOpenDownload}
              >
                <IconExternalLink size={13} />
                Download update
              </button>
            )}
            <button
              type="button"
              id="update-banner-details-btn"
              className="btn btn-sm"
              onClick={onOpenDetails}
            >
              What&apos;s new
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              onClick={onDismiss}
              aria-label="Dismiss update notification for now"
              title="Remind me later"
            >
              <IconX size={14} />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
