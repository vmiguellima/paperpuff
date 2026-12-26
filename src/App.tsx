import { useCallback, useEffect, useState } from "react";
import { ToastRegion, type ToastMessage } from "./components/ToastRegion";
import { ApplicationWorkspace } from "./features/applications/ApplicationWorkspace";
import { ApplicationsView } from "./features/applications/ApplicationsView";
import { GeneralCvView } from "./features/general-cv/GeneralCvView";
import { useGeneralCvSession } from "./features/general-cv/useGeneralCvSession";
import { Sidebar, type AppRoute } from "./features/navigation/Sidebar";
import {
  ImportProfileModal,
  type ImportInitialTab,
} from "./features/profile/ImportProfileModal";
import { ProfileView } from "./features/profile/ProfileView";
import { SettingsView } from "./features/settings/SettingsView";
import { TailorModal } from "./features/tailor/TailorModal";
import { TemplatesView } from "./features/templates/TemplatesView";
import { UpdateBanner } from "./features/updates/UpdateBanner";
import { UpdateModal } from "./features/updates/UpdateModal";
import { useAppUpdater } from "./features/updates/useAppUpdater";
import { CV_LAYOUTS, DEFAULT_LAYOUT_ID } from "./layouts/registry";
import { api, formatApiError } from "./services/api";
import {
  createEmptyProfile,
  hasProfileEntries,
  type ApiKeyStatus,
  type ApplicationRecord,
  type ApplicationStatus,
  type ApplicationSummary,
  type AppSettings,
  type CustomCvTemplate,
  type CustomCvTemplateInput,
  type GeneralCvInput,
  type GeneralCvRecord,
  type OAuthAccountStatus,
  type OAuthSignInResult,
  type ProviderMetadata,
  type SecurityStatus,
  type UserProfile,
} from "./types/domain";

const DEFAULT_SETTINGS: AppSettings = {
  activeProviderId: "openai",
  defaultLayoutId: DEFAULT_LAYOUT_ID,
  pageSize: "a4",
  providerConfigs: {},
  autoCheckUpdates: true,
  skippedUpdateVersion: null,
};

export function App() {
  const [route, setRoute] = useState<AppRoute>("applications");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile>(createEmptyProfile());
  const [applications, setApplications] = useState<ApplicationSummary[]>([]);
  const [selectedApplication, setSelectedApplication] =
    useState<ApplicationRecord | null>(null);
  const [customTemplates, setCustomTemplates] = useState<CustomCvTemplate[]>([]);
  const [savedGeneralCvs, setSavedGeneralCvs] = useState<GeneralCvRecord[]>([]);

  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [providers, setProviders] = useState<ProviderMetadata[]>([]);
  const [keyStatuses, setKeyStatuses] = useState<ApiKeyStatus[]>([]);
  const [oauthStatuses, setOauthStatuses] = useState<OAuthAccountStatus[]>([]);
  const [securityStatus, setSecurityStatus] = useState<SecurityStatus | null>(null);

  const [tailorModalOpen, setTailorModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importInitialTab, setImportInitialTab] = useState<ImportInitialTab>("file");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((text: string, tone: "info" | "error" = "info") => {
    const id = crypto.randomUUID();
    setToasts((prev) => [...prev, { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshGeneralCvs = useCallback(async () => {
    const list = await api.listGeneralCvs();
    setSavedGeneralCvs(list);
  }, []);

  const handleSaveGeneralCv = useCallback(
    async (input: GeneralCvInput): Promise<GeneralCvRecord> => {
      try {
        const saved = await api.saveGeneralCv(input);
        await refreshGeneralCvs();
        return saved;
      } catch (err) {
        notify(formatApiError(err), "error");
        throw err;
      }
    },
    [refreshGeneralCvs, notify]
  );

  const handleDeleteGeneralCv = useCallback(
    async (id: string) => {
      try {
        await api.deleteGeneralCv(id);
        await refreshGeneralCvs();
        notify("General CV language version deleted.");
      } catch (err) {
        notify(formatApiError(err), "error");
      }
    },
    [refreshGeneralCvs, notify]
  );

  const generalCv = useGeneralCvSession({
    profile,
    defaultLayoutId: settings.defaultLayoutId,
    defaultPageSize: settings.pageSize,
    savedGeneralCvs,
    onSaveGeneralCv: handleSaveGeneralCv,
    onDeleteGeneralCv: handleDeleteGeneralCv,
    onNotify: notify,
  });

  const refreshApplications = useCallback(async () => {
    const list = await api.listApplications();
    setApplications(list);
  }, []);

  const refreshCustomTemplates = useCallback(async () => {
    const list = await api.listCustomTemplates();
    setCustomTemplates(list);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      try {
        const [
          loadedProfile,
          loadedApps,
          loadedTemplates,
          loadedGeneralCvs,
          loadedSettings,
          loadedProviders,
          loadedKeys,
          loadedOAuth,
          loadedSecurity,
        ] = await Promise.all([
          api.getProfile(),
          api.listApplications(),
          api.listCustomTemplates(),
          api.listGeneralCvs().catch(() => [] as GeneralCvRecord[]),
          api.getSettings(),
          api.listProviders(),
          api.listApiKeyStatuses(),
          api.listOAuthStatuses(),
          api.getSecurityStatus(),
        ]);

        if (cancelled) return;
        setProfile(loadedProfile);
        setApplications(loadedApps);
        setCustomTemplates(loadedTemplates);
        setSavedGeneralCvs(loadedGeneralCvs);
        setSettings(loadedSettings);
        setProviders(loadedProviders);
        setKeyStatuses(loadedKeys);
        setOauthStatuses(loadedOAuth);
        setSecurityStatus(loadedSecurity);
      } catch (err) {
        if (!cancelled) {
          setLoadError(formatApiError(err));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  const profileReady = hasProfileEntries(profile);

  const handleSaveProfile = async (next: UserProfile, customMessage?: string) => {
    setSavingProfile(true);
    try {
      const saved = await api.saveProfile(next);
      setProfile(saved);
      generalCv.handleProfileSaved(saved);
      notify(customMessage ?? "Profile saved securely on this device.");
    } catch (err) {
      notify(formatApiError(err), "error");
      throw err;
    } finally {
      setSavingProfile(false);
    }
  };

  const openImportModal = (tab: ImportInitialTab = "file") => {
    setImportInitialTab(tab);
    setImportModalOpen(true);
  };

  const handleOpenApplication = async (id: string) => {
    try {
      const record = await api.getApplication(id);
      setSelectedApplication(record);
      setRoute("applications");
    } catch (err) {
      notify(formatApiError(err), "error");
    }
  };

  const handleApplicationUpdated = (record: ApplicationRecord) => {
    setSelectedApplication(record);
    refreshApplications().catch(() => {});
  };

  const handleQuickStatusChange = async (id: string, status: ApplicationStatus) => {
    try {
      await api.updateApplicationStatus(id, status);
      await refreshApplications();
      notify("Application status updated.");
    } catch (err) {
      notify(formatApiError(err), "error");
    }
  };

  const handleDeleteApplication = async (id: string) => {
    try {
      await api.deleteApplication(id);
      if (selectedApplication?.id === id) {
        setSelectedApplication(null);
      }
      await refreshApplications();
      notify("Application deleted.");
    } catch (err) {
      notify(formatApiError(err), "error");
    }
  };

  const handleSaveSettings = useCallback(
    async (next: AppSettings, silent = false) => {
      setSavingSettings(true);
      try {
        const saved = await api.saveSettings(next);
        setSettings(saved);
        if (!silent) {
          notify("Settings saved.");
        }
      } catch (err) {
        notify(formatApiError(err), "error");
      } finally {
        setSavingSettings(false);
      }
    },
    [notify]
  );

  const updater = useAppUpdater({
    bootstrapped: !loading && !loadError,
    settings,
    onPersistSettings: handleSaveSettings,
    onNotify: notify,
  });

  const handleSaveApiKey = async (providerId: string, apiKey: string) => {
    try {
      const status = await api.setProviderApiKey(providerId, apiKey);
      setKeyStatuses((prev) =>
        prev.map((k) => (k.providerId === providerId ? status : k))
      );
      notify(`API key saved securely in ${status.storageBackend}.`);
    } catch (err) {
      notify(formatApiError(err), "error");
    }
  };

  const handleDeleteApiKey = async (providerId: string) => {
    try {
      const status = await api.deleteProviderApiKey(providerId);
      setKeyStatuses((prev) =>
        prev.map((k) => (k.providerId === providerId ? status : k))
      );
      notify("API key removed from OS credential store.");
    } catch (err) {
      notify(formatApiError(err), "error");
    }
  };

  const upsertOAuthStatus = (nextStatus: OAuthAccountStatus) => {
    setOauthStatuses((prev) => {
      const exists = prev.some((o) => o.providerId === nextStatus.providerId);
      if (exists) {
        return prev.map((o) =>
          o.providerId === nextStatus.providerId ? nextStatus : o
        );
      }
      return [...prev, nextStatus];
    });
  };

  const handleOAuthSignIn = async (
    providerId: string,
    forceConsent = false
  ): Promise<OAuthSignInResult | null> => {
    try {
      const result = await api.startOAuthSignIn(providerId, forceConsent);
      upsertOAuthStatus(result.status);
      setSettings(result.settings);
      if (result.status.planUsageEnabled) {
        notify(
          `Signed in${result.status.accountLabel ? ` as ${result.status.accountLabel}` : ""}. Tokens saved securely in ${result.status.storageBackend}.`
        );
      } else {
        notify(
          "Signed in, but ChatGPT plan usage wasn't enabled. You can enable it in Settings or use an API key.",
          "error"
        );
      }
      return result;
    } catch (err) {
      notify(formatApiError(err), "error");
      return null;
    }
  };

  const handleCancelOAuthSignIn = async (providerId: string) => {
    try {
      await api.cancelOAuthSignIn(providerId);
    } catch {
      // No-op if already finished.
    }
  };

  const handleOAuthSignOut = async (providerId: string) => {
    try {
      const result = await api.signOutOAuth(providerId);
      upsertOAuthStatus(result.status);
      notify(result.message, result.remoteRevocationConfirmed ? "info" : "error");
    } catch (err) {
      notify(formatApiError(err), "error");
    }
  };

  const handleOpenOAuthManageUsage = async (providerId: string) => {
    try {
      await api.openOAuthManageUsage(providerId);
    } catch (err) {
      notify(formatApiError(err), "error");
    }
  };

  const handleSaveCustomTemplate = async (
    input: CustomCvTemplateInput
  ): Promise<CustomCvTemplate> => {
    try {
      const saved = await api.saveCustomTemplate(input);
      await refreshCustomTemplates();
      notify(`Saved template "${saved.name}".`);
      return saved;
    } catch (err) {
      notify(formatApiError(err), "error");
      throw err;
    }
  };

  const handleDeleteCustomTemplate = async (id: string) => {
    try {
      await api.deleteCustomTemplate(id);
      await refreshCustomTemplates();
      generalCv.handleTemplateDeleted(id);
      if (settings.defaultLayoutId === id) {
        const reloadedSettings = await api.getSettings();
        setSettings(reloadedSettings);
      }
      notify("Custom template deleted.");
    } catch (err) {
      notify(formatApiError(err), "error");
    }
  };

  const handleSetDefaultLayout = async (layoutId: string) => {
    await handleSaveSettings({
      ...settings,
      defaultLayoutId: layoutId,
    });
  };

  const handleNavigate = (nextRoute: AppRoute) => {
    setRoute(nextRoute);
    if (nextRoute !== "applications") {
      setSelectedApplication(null);
    }
  };

  return (
    <div className="app-shell">
      <a href="#main-workspace" className="skip-link">
        Skip to main content
      </a>

      <Sidebar
        activeRoute={route}
        applicationCount={applications.length}
        templateCount={CV_LAYOUTS.length + customTemplates.length}
        profileReady={profileReady}
        securityStatus={securityStatus}
        appVersion={updater.versionInfo?.currentVersion ?? null}
        updateAvailableVersion={
          updater.updateAvailable && !updater.isVersionSkipped
            ? updater.checkResult?.latestVersion ?? null
            : null
        }
        restartReady={updater.restartReady}
        onOpenUpdate={updater.openModal}
        onNavigate={handleNavigate}
      />

      <main id="main-workspace" className="main-content" tabIndex={-1}>
        {updater.showBanner && (
          <UpdateBanner
            checkResult={updater.checkResult}
            installing={updater.installing}
            downloadProgress={updater.downloadProgress}
            restartReady={updater.restartReady}
            onInstall={() => {
              void updater.installUpdate();
            }}
            onRestart={() => {
              void updater.restartNow();
            }}
            onOpenDownload={() => {
              void updater.openUpdateLink("installer");
            }}
            onOpenDetails={updater.openModal}
            onDismiss={updater.dismissBanner}
          />
        )}

        {loading ? (
          <div className="page-scroll">
            <div className="row-inline text-muted">
              <span className="spinner" aria-hidden="true" />
              <span>Loading Paperpuff…</span>
            </div>
          </div>
        ) : loadError ? (
          <div className="page-scroll">
            <div className="notice notice-error" role="alert">
              <strong>Could not initialize Paperpuff.</strong>
              <span>{loadError}</span>
            </div>
          </div>
        ) : route === "applications" && selectedApplication ? (
          <ApplicationWorkspace
            application={selectedApplication}
            customTemplates={customTemplates}
            defaultPageSize={settings.pageSize}
            activeProviderId={settings.activeProviderId}
            providers={providers}
            providerConfigs={settings.providerConfigs}
            keyStatuses={keyStatuses}
            oauthStatuses={oauthStatuses}
            onBack={() => setSelectedApplication(null)}
            onUpdated={handleApplicationUpdated}
            onOpenTemplates={() => setRoute("templates")}
            onGoToSettings={() => setRoute("settings")}
            onNotify={notify}
          />
        ) : route === "applications" ? (
          <ApplicationsView
            applications={applications}
            profileReady={profileReady}
            onNewApplication={() => setTailorModalOpen(true)}
            onOpenGeneralCv={() => setRoute("general-cv")}
            onOpenProfile={() => setRoute("profile")}
            onImportCv={() => {
              setRoute("profile");
              openImportModal("file");
            }}
            onSelectApplication={handleOpenApplication}
            onStatusChange={handleQuickStatusChange}
            onDeleteApplication={handleDeleteApplication}
          />
        ) : route === "general-cv" ? (
          <GeneralCvView
            profile={profile}
            document={generalCv.document}
            isCustomized={generalCv.isCustomized}
            profileOutOfSync={generalCv.profileOutOfSync}
            layoutId={generalCv.layoutId}
            pageSize={generalCv.pageSize}
            customTemplates={customTemplates}
            savedVersions={generalCv.savedVersions}
            activeVersionId={generalCv.activeVersionId}
            activeLanguageCode={generalCv.activeLanguageCode}
            activeLanguageName={generalCv.activeLanguageName}
            saving={generalCv.saving}
            activeProviderId={settings.activeProviderId}
            providers={providers}
            providerConfigs={settings.providerConfigs}
            keyStatuses={keyStatuses}
            oauthStatuses={oauthStatuses}
            onDocumentChange={generalCv.handleDocumentChange}
            onSwitchHeadersLanguage={generalCv.handleSwitchHeadersLanguage}
            onCreateLanguageVersion={generalCv.handleCreateLanguageVersion}
            onTranslateCurrentVersion={generalCv.handleTranslateCurrentVersion}
            onSelectVersion={generalCv.handleSelectVersion}
            onDeleteVersion={generalCv.handleDeleteVersion}
            onResetToProfile={generalCv.handleResetToProfile}
            onLayoutChange={generalCv.setLayoutId}
            onPageSizeChange={generalCv.setPageSize}
            onOpenProfile={() => setRoute("profile")}
            onImportCv={() => {
              setRoute("profile");
              openImportModal("file");
            }}
            onOpenTemplates={() => setRoute("templates")}
            onGoToSettings={() => setRoute("settings")}
            onNotify={notify}
          />
        ) : route === "profile" ? (
          <ProfileView
            profile={profile}
            saving={savingProfile}
            onSave={(next) => handleSaveProfile(next)}
            onOpenImport={openImportModal}
            onOpenGeneralCv={() => setRoute("general-cv")}
          />
        ) : route === "templates" ? (
          <TemplatesView
            profile={profile}
            customTemplates={customTemplates}
            defaultLayoutId={settings.defaultLayoutId}
            defaultPageSize={settings.pageSize}
            activeProviderId={settings.activeProviderId}
            providers={providers}
            providerConfigs={settings.providerConfigs}
            keyStatuses={keyStatuses}
            oauthStatuses={oauthStatuses}
            onSaveTemplate={handleSaveCustomTemplate}
            onDeleteTemplate={handleDeleteCustomTemplate}
            onSetDefaultLayout={handleSetDefaultLayout}
            onGoToSettings={() => setRoute("settings")}
            onOpenOAuthManageUsage={handleOpenOAuthManageUsage}
            onNotify={notify}
          />
        ) : (
          <SettingsView
            settings={settings}
            customTemplates={customTemplates}
            providers={providers}
            keyStatuses={keyStatuses}
            oauthStatuses={oauthStatuses}
            securityStatus={securityStatus}
            saving={savingSettings}
            updater={updater}
            onSaveSettings={(next) => handleSaveSettings(next)}
            onSaveApiKey={handleSaveApiKey}
            onDeleteApiKey={handleDeleteApiKey}
            onOAuthSignIn={handleOAuthSignIn}
            onCancelOAuthSignIn={handleCancelOAuthSignIn}
            onOAuthSignOut={handleOAuthSignOut}
            onOpenOAuthManageUsage={handleOpenOAuthManageUsage}
          />
        )}
      </main>

      <TailorModal
        open={tailorModalOpen}
        profile={profile}
        activeProviderId={settings.activeProviderId}
        defaultLayoutId={settings.defaultLayoutId}
        providers={providers}
        providerConfigs={settings.providerConfigs}
        keyStatuses={keyStatuses}
        oauthStatuses={oauthStatuses}
        profileReady={profileReady}
        onClose={() => setTailorModalOpen(false)}
        onSaveProfile={handleSaveProfile}
        onGoToProfile={() => setRoute("profile")}
        onGoToSettings={() => setRoute("settings")}
        onOpenOAuthManageUsage={handleOpenOAuthManageUsage}
        onCreated={(created) => {
          setSelectedApplication(created);
          setRoute("applications");
          refreshApplications().catch(() => {});
          notify("Tailored CV created from your verified profile.");
        }}
      />

      <ImportProfileModal
        open={importModalOpen}
        initialTab={importInitialTab}
        existingProfile={profile}
        activeProviderId={settings.activeProviderId}
        providers={providers}
        providerConfigs={settings.providerConfigs}
        keyStatuses={keyStatuses}
        oauthStatuses={oauthStatuses}
        onClose={() => setImportModalOpen(false)}
        onGoToSettings={() => setRoute("settings")}
        onOpenOAuthManageUsage={handleOpenOAuthManageUsage}
        onApplyProfile={async (merged, toastMessage) => {
          await handleSaveProfile(merged, toastMessage);
          setRoute("profile");
        }}
      />

      <UpdateModal
        open={updater.modalOpen}
        checkResult={updater.checkResult}
        installing={updater.installing}
        downloadProgress={updater.downloadProgress}
        installError={updater.installError}
        restartReady={updater.restartReady}
        onClose={updater.closeModal}
        onInstall={() => {
          void updater.installUpdate();
        }}
        onRestart={() => {
          void updater.restartNow();
        }}
        onOpenInstaller={() => {
          void updater.openUpdateLink("installer");
        }}
        onOpenReleasePage={() => {
          void updater.openUpdateLink("releasePage");
        }}
        onSkipVersion={() => {
          void updater.skipCurrentVersion();
        }}
      />

      <ToastRegion toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
export default App;
