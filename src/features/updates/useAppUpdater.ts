import { useCallback, useEffect, useRef, useState } from "react";
import { api, formatApiError } from "../../services/api";
import type {
  AppSettings,
  AppVersionInfo,
  UpdateCheckResult,
  UpdateDownloadEvent,
  UpdateOpenTarget,
} from "../../types/domain";

export interface UpdateDownloadProgress {
  stage: "downloading" | "installing";
  downloadedBytes: number;
  contentLength: number | null;
}

export interface AppUpdaterController {
  versionInfo: AppVersionInfo | null;
  checkResult: UpdateCheckResult | null;
  checking: boolean;
  installing: boolean;
  downloadProgress: UpdateDownloadProgress | null;
  installError: string | null;
  restartReady: boolean;
  modalOpen: boolean;
  updateAvailable: boolean;
  isVersionSkipped: boolean;
  showBanner: boolean;
  openModal: () => void;
  closeModal: () => void;
  dismissBanner: () => void;
  checkForUpdates: (options?: { manual?: boolean }) => Promise<UpdateCheckResult | null>;
  installUpdate: () => Promise<void>;
  restartNow: () => Promise<void>;
  openUpdateLink: (target: UpdateOpenTarget) => Promise<void>;
  skipCurrentVersion: () => Promise<void>;
  clearSkippedVersion: () => Promise<void>;
}

interface UseAppUpdaterOptions {
  bootstrapped: boolean;
  settings: AppSettings;
  onPersistSettings: (next: AppSettings, silent?: boolean) => Promise<void>;
  onNotify: (text: string, tone?: "info" | "error") => void;
}

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes) || bytes <= 0) {
    return "";
  }
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  if (bytes >= 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${bytes} B`;
}

export function computeDownloadPercent(
  downloadedBytes: number,
  contentLength: number | null
): number | null {
  if (!contentLength || contentLength <= 0) {
    return null;
  }
  return Math.max(0, Math.min(100, Math.round((downloadedBytes / contentLength) * 100)));
}

export function formatCheckedTime(iso: string | null | undefined): string | null {
  if (!iso) {
    return null;
  }
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function useAppUpdater({
  bootstrapped,
  settings,
  onPersistSettings,
  onNotify,
}: UseAppUpdaterOptions): AppUpdaterController {
  const [versionInfo, setVersionInfo] = useState<AppVersionInfo | null>(null);
  const [checkResult, setCheckResult] = useState<UpdateCheckResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [downloadProgress, setDownloadProgress] =
    useState<UpdateDownloadProgress | null>(null);
  const [installError, setInstallError] = useState<string | null>(null);
  const [restartReady, setRestartReady] = useState(false);
  const [dismissedBannerVersion, setDismissedBannerVersion] = useState<string | null>(
    null
  );
  const [modalOpen, setModalOpen] = useState(false);

  const startupCheckRanRef = useRef(false);
  const checkingRef = useRef(false);

  // Load app version & updater capability once after bootstrap.
  useEffect(() => {
    if (!bootstrapped) return;
    let cancelled = false;
    api
      .getAppVersionInfo()
      .then((info) => {
        if (!cancelled) {
          setVersionInfo(info);
        }
      })
      .catch(() => {
        // Non-fatal in non-Tauri environments or preview tests.
      });
    return () => {
      cancelled = true;
    };
  }, [bootstrapped]);

  const checkForUpdates = useCallback(
    async ({ manual = false }: { manual?: boolean } = {}): Promise<UpdateCheckResult | null> => {
      if (checkingRef.current) {
        return null;
      }
      checkingRef.current = true;
      setChecking(true);
      setInstallError(null);

      try {
        const result = await api.checkForUpdates();
        setCheckResult(result);

        if (manual) {
          setDismissedBannerVersion(null);
          if (result.status === "upToDate") {
            onNotify(`Paperpuff v${result.currentVersion} is up to date.`);
          } else if (result.status === "error") {
            onNotify(
              result.message ?? "Could not check for updates right now.",
              "error"
            );
          } else if (result.status === "updateAvailable" && result.latestVersion) {
            onNotify(`Paperpuff v${result.latestVersion} is available.`);
          }
        }
        return result;
      } catch (err) {
        const message = formatApiError(err);
        if (manual) {
          onNotify(message, "error");
        }
        return null;
      } finally {
        checkingRef.current = false;
        setChecking(false);
      }
    },
    [onNotify]
  );

  // Run automatic startup check once if enabled in Settings.
  useEffect(() => {
    if (!bootstrapped || startupCheckRanRef.current) {
      return;
    }
    startupCheckRanRef.current = true;
    if (settings.autoCheckUpdates === false) {
      return;
    }
    void checkForUpdates({ manual: false });
  }, [bootstrapped, settings.autoCheckUpdates, checkForUpdates]);

  const installUpdate = useCallback(async () => {
    if (installing || restartReady) {
      return;
    }
    setInstalling(true);
    setInstallError(null);
    setDownloadProgress({
      stage: "downloading",
      downloadedBytes: 0,
      contentLength: null,
    });

    const handleEvent = (event: UpdateDownloadEvent) => {
      switch (event.event) {
        case "started":
          setDownloadProgress({
            stage: "downloading",
            downloadedBytes: 0,
            contentLength: event.data.contentLength,
          });
          break;
        case "progress":
          setDownloadProgress({
            stage: "downloading",
            downloadedBytes: event.data.downloadedBytes,
            contentLength: event.data.contentLength,
          });
          break;
        case "installing":
          setDownloadProgress((prev) => ({
            stage: "installing",
            downloadedBytes: prev?.downloadedBytes ?? 0,
            contentLength: prev?.contentLength ?? null,
          }));
          break;
        case "finished":
          if (event.data.restartRequired) {
            setRestartReady(true);
          }
          break;
      }
    };

    try {
      await api.installAvailableUpdate(handleEvent);
      setRestartReady(true);
      onNotify("Update installed. Restart Paperpuff to finish applying it.");
    } catch (err) {
      const msg = formatApiError(err);
      setInstallError(msg);
      onNotify(msg, "error");
    } finally {
      setInstalling(false);
      setDownloadProgress(null);
    }
  }, [installing, restartReady, onNotify]);

  const restartNow = useCallback(async () => {
    try {
      await api.restartToApplyUpdate();
    } catch (err) {
      onNotify(formatApiError(err), "error");
    }
  }, [onNotify]);

  const openUpdateLink = useCallback(
    async (target: UpdateOpenTarget) => {
      try {
        await api.openUpdateLink(target);
      } catch (err) {
        onNotify(formatApiError(err), "error");
      }
    },
    [onNotify]
  );

  const dismissBanner = useCallback(() => {
    if (checkResult?.latestVersion) {
      setDismissedBannerVersion(checkResult.latestVersion);
    }
  }, [checkResult?.latestVersion]);

  const skipCurrentVersion = useCallback(async () => {
    const versionToSkip = checkResult?.latestVersion;
    if (!versionToSkip) return;
    await onPersistSettings(
      {
        ...settings,
        skippedUpdateVersion: versionToSkip,
      },
      true
    );
    setDismissedBannerVersion(versionToSkip);
    setModalOpen(false);
    onNotify(
      `Skipped Paperpuff v${versionToSkip}. You can still update anytime from Settings.`
    );
  }, [checkResult?.latestVersion, onPersistSettings, settings, onNotify]);

  const clearSkippedVersion = useCallback(async () => {
    await onPersistSettings(
      {
        ...settings,
        skippedUpdateVersion: null,
      },
      true
    );
    setDismissedBannerVersion(null);
    onNotify("Cleared skipped update version.");
  }, [onPersistSettings, settings, onNotify]);

  const updateAvailable = Boolean(
    checkResult?.status === "updateAvailable" && checkResult.latestVersion
  );
  const isVersionSkipped = Boolean(
    checkResult?.latestVersion &&
      settings.skippedUpdateVersion === checkResult.latestVersion
  );
  const showBanner = Boolean(
    restartReady ||
      installing ||
      (updateAvailable &&
        !isVersionSkipped &&
        dismissedBannerVersion !== checkResult?.latestVersion)
  );

  return {
    versionInfo,
    checkResult,
    checking,
    installing,
    downloadProgress,
    installError,
    restartReady,
    modalOpen,
    updateAvailable,
    isVersionSkipped,
    showBanner,
    openModal: () => setModalOpen(true),
    closeModal: () => setModalOpen(false),
    dismissBanner,
    checkForUpdates,
    installUpdate,
    restartNow,
    openUpdateLink,
    skipCurrentVersion,
    clearSkippedVersion,
  };
}
