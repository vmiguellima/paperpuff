import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Sidebar } from "../features/navigation/Sidebar";
import { SettingsView } from "../features/settings/SettingsView";
import { UpdateBanner } from "../features/updates/UpdateBanner";
import { UpdateModal } from "../features/updates/UpdateModal";
import {
  computeDownloadPercent,
  formatBytes,
  useAppUpdater,
} from "../features/updates/useAppUpdater";
import { DEFAULT_LAYOUT_ID } from "../layouts/registry";
import { api } from "../services/api";
import type {
  AppSettings,
  AppVersionInfo,
  ProviderMetadata,
  UpdateCheckResult,
  UpdateDownloadEvent,
} from "../types/domain";

const baseSettings: AppSettings = {
  activeProviderId: "openai",
  defaultLayoutId: DEFAULT_LAYOUT_ID,
  pageSize: "a4",
  providerConfigs: {
    openai: {
      model: "gpt-4o-mini",
      baseUrl: "https://api.openai.com/v1",
      authMethod: "apiKey",
    },
  },
  autoCheckUpdates: true,
  skippedUpdateVersion: null,
};

const sampleProvider: ProviderMetadata = {
  id: "openai",
  name: "OpenAI (ChatGPT)",
  description: "OpenAI provider",
  defaultModel: "gpt-4o-mini",
  suggestedModels: ["gpt-4o-mini"],
  requiresApiKey: true,
  supportsCustomBaseUrl: true,
  defaultBaseUrl: "https://api.openai.com/v1",
  isOffline: false,
  oauth: null,
};

const signedUpdateResult: UpdateCheckResult = {
  status: "updateAvailable",
  currentVersion: "0.5.0",
  latestVersion: "0.6.0",
  releaseName: "Paperpuff v0.6.0",
  releaseNotes: "## Highlights\n- **Faster tailoring** with `v0.6.0`\n- Built-in auto-updates",
  publishedAt: "2026-12-20T12:00:00Z",
  releasePageUrl: "https://github.com/vmiguellima/paperpuff/releases/tag/v0.6.0",
  source: "tauriUpdater",
  canAutoInstall: true,
  matchedAsset: null,
  checkedAt: "2026-12-20T12:30:00Z",
  message: null,
};

const githubFallbackResult: UpdateCheckResult = {
  status: "updateAvailable",
  currentVersion: "0.5.0",
  latestVersion: "0.6.0",
  releaseName: "Paperpuff v0.6.0",
  releaseNotes: "## What's New\n- Direct installer match",
  publishedAt: "2026-12-20T12:00:00Z",
  releasePageUrl: "https://github.com/vmiguellima/paperpuff/releases/tag/v0.6.0",
  source: "githubReleases",
  canAutoInstall: false,
  matchedAsset: {
    fileName: "Paperpuff_0.6.0_aarch64.dmg",
    downloadUrl:
      "https://github.com/vmiguellima/paperpuff/releases/download/v0.6.0/Paperpuff_0.6.0_aarch64.dmg",
    sizeBytes: 12_582_912,
  },
  checkedAt: "2026-12-20T12:30:00Z",
  message: null,
};

describe("Paperpuff App Updater UI & Hook", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("formats byte sizes and download percentages accurately", () => {
    expect(formatBytes(null)).toBe("");
    expect(formatBytes(0)).toBe("");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2 KB");
    expect(formatBytes(12_582_912)).toBe("12.0 MB");
    expect(computeDownloadPercent(50, 100)).toBe(50);
    expect(computeDownloadPercent(150, 100)).toBe(100);
    expect(computeDownloadPercent(10, null)).toBeNull();
  });

  it("renders UpdateBanner for signed updates, download progress, restart ready, and GitHub fallback", () => {
    const onInstall = vi.fn();
    const onRestart = vi.fn();
    const onOpenDownload = vi.fn();
    const onOpenDetails = vi.fn();
    const onDismiss = vi.fn();

    const { rerender } = render(
      <UpdateBanner
        checkResult={signedUpdateResult}
        installing={false}
        downloadProgress={null}
        restartReady={false}
        onInstall={onInstall}
        onRestart={onRestart}
        onOpenDownload={onOpenDownload}
        onOpenDetails={onOpenDetails}
        onDismiss={onDismiss}
      />
    );

    expect(screen.getByText("Paperpuff v0.6.0 is available")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Install & update/i }));
    expect(onInstall).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /What's new/i }));
    expect(onOpenDetails).toHaveBeenCalledTimes(1);

    fireEvent.click(
      screen.getByRole("button", { name: /Dismiss update notification/i })
    );
    expect(onDismiss).toHaveBeenCalledTimes(1);

    // Downloading state with progress bar
    rerender(
      <UpdateBanner
        checkResult={signedUpdateResult}
        installing={true}
        downloadProgress={{
          stage: "downloading",
          downloadedBytes: 6_291_456,
          contentLength: 12_582_912,
        }}
        restartReady={false}
        onInstall={onInstall}
        onRestart={onRestart}
        onOpenDownload={onOpenDownload}
        onOpenDetails={onOpenDetails}
        onDismiss={onDismiss}
      />
    );
    expect(screen.getByText(/Downloading Paperpuff v0\.6\.0/i)).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "50");

    // Restart ready state
    rerender(
      <UpdateBanner
        checkResult={signedUpdateResult}
        installing={false}
        downloadProgress={null}
        restartReady={true}
        onInstall={onInstall}
        onRestart={onRestart}
        onOpenDownload={onOpenDownload}
        onOpenDetails={onOpenDetails}
        onDismiss={onDismiss}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: /Restart now/i }));
    expect(onRestart).toHaveBeenCalledTimes(1);

    // GitHub Releases fallback state
    rerender(
      <UpdateBanner
        checkResult={githubFallbackResult}
        installing={false}
        downloadProgress={null}
        restartReady={false}
        onInstall={onInstall}
        onRestart={onRestart}
        onOpenDownload={onOpenDownload}
        onOpenDetails={onOpenDetails}
        onDismiss={onDismiss}
      />
    );
    expect(screen.getByText(/Paperpuff_0\.6\.0_aarch64\.dmg/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Download update/i }));
    expect(onOpenDownload).toHaveBeenCalledTimes(1);
  });

  it("renders UpdateModal release notes safely and supports skipping a version", () => {
    const onSkipVersion = vi.fn();
    const onOpenInstaller = vi.fn();
    const onOpenReleasePage = vi.fn();

    render(
      <UpdateModal
        open={true}
        checkResult={githubFallbackResult}
        installing={false}
        downloadProgress={null}
        installError={null}
        restartReady={false}
        onClose={vi.fn()}
        onInstall={vi.fn()}
        onRestart={vi.fn()}
        onOpenInstaller={onOpenInstaller}
        onOpenReleasePage={onOpenReleasePage}
        onSkipVersion={onSkipVersion}
      />
    );

    expect(screen.getByText("v0.5.0 → v0.6.0")).toBeInTheDocument();
    expect(screen.getByText("Direct installer match")).toBeInTheDocument();
    expect(screen.getByText(/Paperpuff_0\.6\.0_aarch64\.dmg/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Skip v0\.6\.0/i }));
    expect(onSkipVersion).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /Download installer/i }));
    expect(onOpenInstaller).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /View on GitHub/i }));
    expect(onOpenReleasePage).toHaveBeenCalledTimes(1);
  });

  it("checks automatically on startup when enabled and skips network check when disabled", async () => {
    const versionInfo: AppVersionInfo = {
      currentVersion: "0.5.0",
      platform: "macos",
      arch: "aarch64",
      nativeUpdaterConfigured: true,
    };
    const versionSpy = vi.spyOn(api, "getAppVersionInfo").mockResolvedValue(versionInfo);
    const checkSpy = vi.spyOn(api, "checkForUpdates").mockResolvedValue(signedUpdateResult);
    const persistSettings = vi.fn().mockResolvedValue(undefined);
    const notify = vi.fn();

    const { result } = renderHook(() =>
      useAppUpdater({
        bootstrapped: true,
        settings: baseSettings,
        onPersistSettings: persistSettings,
        onNotify: notify,
      })
    );

    await waitFor(() => {
      expect(checkSpy).toHaveBeenCalledTimes(1);
      expect(result.current.showBanner).toBe(true);
      expect(result.current.versionInfo?.currentVersion).toBe("0.5.0");
    });

    // Installing streams progress events and transitions to restartReady
    vi.spyOn(api, "installAvailableUpdate").mockImplementation(async (onEvent) => {
      const events: UpdateDownloadEvent[] = [
        { event: "started", data: { contentLength: 1000 } },
        {
          event: "progress",
          data: { chunkLength: 500, downloadedBytes: 500, contentLength: 1000 },
        },
        { event: "installing" },
        { event: "finished", data: { restartRequired: true } },
      ];
      for (const ev of events) {
        onEvent?.(ev);
      }
    });

    await act(async () => {
      await result.current.installUpdate();
    });
    expect(result.current.restartReady).toBe(true);

    // Skipping version persists skippedUpdateVersion
    await act(async () => {
      await result.current.skipCurrentVersion();
    });
    expect(persistSettings).toHaveBeenCalledWith(
      expect.objectContaining({ skippedUpdateVersion: "0.6.0" }),
      true
    );

    // Disabled autoCheckUpdates skips automatic startup check completely
    checkSpy.mockClear();
    versionSpy.mockClear();

    renderHook(() =>
      useAppUpdater({
        bootstrapped: true,
        settings: { ...baseSettings, autoCheckUpdates: false },
        onPersistSettings: persistSettings,
        onNotify: notify,
      })
    );

    await waitFor(() => {
      expect(versionSpy).toHaveBeenCalledTimes(1);
    });
    expect(checkSpy).not.toHaveBeenCalled();
  });

  it("lets users toggle automatic startup checks and trigger manual checks in SettingsView and Sidebar", async () => {
    const onSaveSettings = vi.fn().mockResolvedValue(undefined);
    const checkForUpdates = vi.fn().mockResolvedValue(githubFallbackResult);
    const openModal = vi.fn();

    render(
      <>
        <Sidebar
          activeRoute="settings"
          applicationCount={2}
          templateCount={2}
          profileReady={true}
          securityStatus={null}
          appVersion="0.5.0"
          updateAvailableVersion="0.6.0"
          onOpenUpdate={openModal}
          onNavigate={vi.fn()}
        />
        <SettingsView
          settings={baseSettings}
          providers={[sampleProvider]}
          keyStatuses={[{ providerId: "openai", configured: true, storageBackend: "Keychain" }]}
          oauthStatuses={[]}
          securityStatus={null}
          saving={false}
          updater={{
            versionInfo: {
              currentVersion: "0.5.0",
              platform: "macos",
              arch: "aarch64",
              nativeUpdaterConfigured: false,
            },
            checkResult: githubFallbackResult,
            checking: false,
            installing: false,
            downloadProgress: null,
            installError: null,
            restartReady: false,
            modalOpen: false,
            updateAvailable: true,
            isVersionSkipped: false,
            showBanner: true,
            openModal,
            closeModal: vi.fn(),
            dismissBanner: vi.fn(),
            checkForUpdates,
            installUpdate: vi.fn().mockResolvedValue(undefined),
            restartNow: vi.fn().mockResolvedValue(undefined),
            openUpdateLink: vi.fn().mockResolvedValue(undefined),
            skipCurrentVersion: vi.fn().mockResolvedValue(undefined),
            clearSkippedVersion: vi.fn().mockResolvedValue(undefined),
          }}
          onSaveSettings={onSaveSettings}
          onSaveApiKey={vi.fn().mockResolvedValue(undefined)}
          onDeleteApiKey={vi.fn().mockResolvedValue(undefined)}
          onOAuthSignIn={vi.fn().mockResolvedValue(null)}
          onCancelOAuthSignIn={vi.fn().mockResolvedValue(undefined)}
          onOAuthSignOut={vi.fn().mockResolvedValue(undefined)}
          onOpenOAuthManageUsage={vi.fn().mockResolvedValue(undefined)}
        />
      </>
    );

    // Sidebar displays version and clickable update pill
    expect(screen.getByText("Update v0.6.0")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Update v0\.6\.0/i }));
    expect(openModal).toHaveBeenCalledTimes(1);

    // Manual update check button works
    fireEvent.click(screen.getByRole("button", { name: /Check for updates/i }));
    expect(checkForUpdates).toHaveBeenCalledWith({ manual: true });

    // Toggling auto-check checkbox marks settings dirty and saves autoCheckUpdates: false
    const checkbox = screen.getByLabelText("Automatically check for updates on startup");
    expect(checkbox).toBeChecked();
    fireEvent.click(checkbox);
    expect(checkbox).not.toBeChecked();

    fireEvent.click(screen.getByRole("button", { name: "Save settings" }));
    await waitFor(() => {
      expect(onSaveSettings).toHaveBeenCalledWith(
        expect.objectContaining({ autoCheckUpdates: false })
      );
    });
  });

  it("displays Signed auto-updates badge, last-checked time, and Release notes button when up to date", () => {
    const openUpdateLink = vi.fn().mockResolvedValue(undefined);

    render(
      <SettingsView
        settings={baseSettings}
        providers={[sampleProvider]}
        keyStatuses={[{ providerId: "openai", configured: true, storageBackend: "Keychain" }]}
        oauthStatuses={[]}
        securityStatus={null}
        saving={false}
        updater={{
          versionInfo: {
            currentVersion: "0.5.1",
            platform: "macos",
            arch: "aarch64",
            nativeUpdaterConfigured: true,
          },
          checkResult: {
            status: "upToDate",
            currentVersion: "0.5.1",
            latestVersion: "0.5.1",
            releaseName: null,
            releaseNotes: null,
            publishedAt: null,
            releasePageUrl: "https://github.com/vmiguellima/paperpuff/releases/latest",
            source: "tauriUpdater",
            canAutoInstall: false,
            matchedAsset: null,
            checkedAt: "2026-12-18T16:05:00Z",
            message: "You are running the latest version of Paperpuff.",
          },
          checking: false,
          installing: false,
          downloadProgress: null,
          installError: null,
          restartReady: false,
          modalOpen: false,
          updateAvailable: false,
          isVersionSkipped: false,
          showBanner: false,
          openModal: vi.fn(),
          closeModal: vi.fn(),
          dismissBanner: vi.fn(),
          checkForUpdates: vi.fn().mockResolvedValue(null),
          installUpdate: vi.fn().mockResolvedValue(undefined),
          restartNow: vi.fn().mockResolvedValue(undefined),
          openUpdateLink,
          skipCurrentVersion: vi.fn().mockResolvedValue(undefined),
          clearSkippedVersion: vi.fn().mockResolvedValue(undefined),
        }}
        onSaveSettings={vi.fn().mockResolvedValue(undefined)}
        onSaveApiKey={vi.fn().mockResolvedValue(undefined)}
        onDeleteApiKey={vi.fn().mockResolvedValue(undefined)}
        onOAuthSignIn={vi.fn().mockResolvedValue(null)}
        onCancelOAuthSignIn={vi.fn().mockResolvedValue(undefined)}
        onOAuthSignOut={vi.fn().mockResolvedValue(undefined)}
        onOpenOAuthManageUsage={vi.fn().mockResolvedValue(undefined)}
      />
    );

    expect(screen.getByText("v0.5.1")).toBeInTheDocument();
    expect(screen.getByText("Signed auto-updates")).toBeInTheDocument();
    expect(screen.getByText(/Last checked at/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Release notes/i }));
    expect(openUpdateLink).toHaveBeenCalledWith("releasePage");
  });
});
