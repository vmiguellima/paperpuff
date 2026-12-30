import { useCallback, useEffect, useMemo, useState } from "react";
import { ToastRegion, type ToastMessage } from "./components/ToastRegion";
import { ApplicationWorkspace } from "./features/applications/ApplicationWorkspace";
import { ApplicationsView } from "./features/applications/ApplicationsView";
import { buildGeneralCvDocument } from "./features/cv/cvDocumentBuilder";
import { findLanguagePreset } from "./features/cv/cvLanguages";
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
  type CvLabels,
  type GeneralCvInput,
  type GeneralCvRecord,
  type OAuthAccountStatus,
  type OAuthSignInResult,
  type ProfileRecord,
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
  const [profiles, setProfiles] = useState<ProfileRecord[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const [openAddLanguageRequest, setOpenAddLanguageRequest] = useState(0);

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

  const refreshProfiles = useCallback(async (): Promise<ProfileRecord[]> => {
    const list = await api.listProfiles();
    setProfiles(list);
    const primary = list.find((p) => p.isPrimary) ?? list[0] ?? null;
    if (primary) {
      setProfile(primary.profile);
    }
    return list;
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

  const primaryProfileRecord = useMemo(
    () => profiles.find((p) => p.isPrimary) ?? profiles[0] ?? null,
    [profiles]
  );

  const activeProfileRecord = useMemo(
    () =>
      (activeProfileId
        ? profiles.find((p) => p.id === activeProfileId) ?? null
        : null) ?? primaryProfileRecord,
    [profiles, activeProfileId, primaryProfileRecord]
  );

  const activeProfile = activeProfileRecord?.profile ?? profile;
  const activeProfileLanguageCode = activeProfileRecord?.languageCode ?? "en";
  const activeProfileLanguageName = activeProfileRecord?.languageName ?? "English";

  const generalCv = useGeneralCvSession({
    profile: primaryProfileRecord?.profile ?? profile,
    profiles,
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
          loadedProfiles,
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
          api.listProfiles().catch(() => [] as ProfileRecord[]),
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
        setProfiles(loadedProfiles);
        const primary =
          loadedProfiles.find((p) => p.isPrimary) ?? loadedProfiles[0] ?? null;
        if (primary) {
          setActiveProfileId(primary.id);
          setProfile(primary.profile);
        } else {
          setProfile(loadedProfile);
        }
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

  const profileReady =
    profiles.length > 0
      ? profiles.some((p) => hasProfileEntries(p.profile))
      : hasProfileEntries(profile);

  const handleSaveProfile = async (
    next: UserProfile,
    customMessage?: string,
    targetRecordOverride?: ProfileRecord | null
  ) => {
    setSavingProfile(true);
    try {
      const targetRecord =
        targetRecordOverride !== undefined
          ? targetRecordOverride
          : activeProfileRecord;

      const savedRecord = await api
        .saveProfileVersion({
          id: targetRecord?.id ?? null,
          languageCode: targetRecord?.languageCode ?? "en",
          languageName: targetRecord?.languageName ?? "English",
          isPrimary: targetRecord ? targetRecord.isPrimary : true,
          profile: next,
        })
        .catch(async (err) => {
          // Fallback cleanly if running under an older mock without save_profile_version.
          if (String(err).includes("save_profile_version")) {
            const legacySaved = await api.saveProfile(next);
            setProfile(legacySaved);
            generalCv.handleProfileSaved(legacySaved);
            notify(customMessage ?? "Profile saved securely on this device.");
            return null;
          }
          throw err;
        });

      if (savedRecord) {
        await refreshProfiles();
        if (!targetRecordOverride) {
          setActiveProfileId(savedRecord.id);
        }
        generalCv.handleProfileSaved(
          savedRecord.profile,
          savedRecord.languageCode
        );
        notify(
          customMessage ??
            (profiles.length > 1
              ? `${savedRecord.languageName} profile saved securely on this device.`
              : "Profile saved securely on this device.")
        );
      }
    } catch (err) {
      notify(formatApiError(err), "error");
      throw err;
    } finally {
      setSavingProfile(false);
    }
  };

  const seedGeneralCvHeadersForLanguage = async (
    languageCode: string,
    languageName: string,
    profileData: UserProfile,
    profileUpdatedAt: string,
    suggestedLabels?: CvLabels | null
  ) => {
    const normalized = languageCode.toLowerCase();
    const alreadyExists = savedGeneralCvs.some(
      (g) => g.languageCode.toLowerCase() === normalized
    );
    if (alreadyExists) return;

    const labels =
      suggestedLabels ?? findLanguagePreset(normalized)?.labels ?? null;
    if (!labels) return;

    const doc = {
      ...buildGeneralCvDocument(profileData),
      language: normalized,
      labels,
    };
    await api
      .saveGeneralCv({
        id: null,
        languageCode: normalized,
        languageName,
        isPrimary: false,
        document: doc,
        layoutId: settings.defaultLayoutId,
        pageSize: settings.pageSize,
        contentCustomized: false,
        profileUpdatedAt,
      })
      .then(() => refreshGeneralCvs())
      .catch(() => {});
  };

  const handleCreateLanguageProfile = async (params: {
    profile: UserProfile;
    languageCode: string;
    languageName: string;
    suggestedLabels?: CvLabels | null;
    action: "ai" | "copy" | "blank";
    providerUsed?: string;
  }) => {
    setSavingProfile(true);
    try {
      // If the user has unsaved/legacy data and no ProfileRecord yet, save the primary one first.
      if (profiles.length === 0 && hasProfileEntries(profile)) {
        const currentCode = activeProfileLanguageCode.toLowerCase();
        if (currentCode !== params.languageCode.toLowerCase()) {
          await api
            .saveProfileVersion({
              id: null,
              languageCode: currentCode,
              languageName: activeProfileLanguageName,
              isPrimary: true,
              profile,
            })
            .catch(() => {});
        }
      }

      const saved = await api.saveProfileVersion({
        id: null,
        languageCode: params.languageCode,
        languageName: params.languageName,
        isPrimary: profiles.length === 0 && !hasProfileEntries(profile),
        profile: params.profile,
      });

      await refreshProfiles();
      setActiveProfileId(saved.id);

      // For AI translations (especially non-preset languages), seed General CV headers cleanly.
      if (params.suggestedLabels) {
        await seedGeneralCvHeadersForLanguage(
          saved.languageCode,
          saved.languageName,
          saved.profile,
          saved.updatedAt,
          params.suggestedLabels
        );
      }

      notify(
        params.action === "ai"
          ? `Created ${saved.languageName} profile with ${params.providerUsed ?? "AI"}.`
          : params.action === "blank"
            ? `Created blank ${saved.languageName} profile. Fill in details or prefill from a CV.`
            : `Created ${saved.languageName} profile. Edit any section to localize your details.`
      );
    } catch (err) {
      notify(formatApiError(err), "error");
      throw err;
    } finally {
      setSavingProfile(false);
    }
  };

  const handleTranslateCurrentProfile = async (params: {
    profile: UserProfile;
    languageCode: string;
    languageName: string;
    suggestedLabels?: CvLabels | null;
    providerUsed?: string;
  }) => {
    setSavingProfile(true);
    try {
      const saved = await api.saveProfileVersion({
        id: activeProfileRecord?.id ?? null,
        languageCode: params.languageCode,
        languageName: params.languageName,
        isPrimary: activeProfileRecord ? activeProfileRecord.isPrimary : true,
        profile: params.profile,
      });
      await refreshProfiles();
      setActiveProfileId(saved.id);
      generalCv.handleProfileSaved(saved.profile, saved.languageCode);

      if (params.suggestedLabels) {
        await seedGeneralCvHeadersForLanguage(
          saved.languageCode,
          saved.languageName,
          saved.profile,
          saved.updatedAt,
          params.suggestedLabels
        );
      }

      notify(
        `Translated profile to ${saved.languageName} with ${params.providerUsed ?? "AI"}.`
      );
    } catch (err) {
      notify(formatApiError(err), "error");
      throw err;
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangeProfileLanguageLabel = async (
    languageCode: string,
    languageName: string
  ) => {
    setSavingProfile(true);
    try {
      const saved = await api.saveProfileVersion({
        id: activeProfileRecord?.id ?? null,
        languageCode,
        languageName,
        isPrimary: activeProfileRecord ? activeProfileRecord.isPrimary : true,
        profile: activeProfile,
      });
      await Promise.all([refreshProfiles(), refreshGeneralCvs()]);
      setActiveProfileId(saved.id);
      notify(`Profile language updated to ${saved.languageName}.`);
    } catch (err) {
      notify(formatApiError(err), "error");
      throw err;
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSetPrimaryProfile = async (id: string) => {
    const target = profiles.find((p) => p.id === id);
    if (!target) return;
    setSavingProfile(true);
    try {
      await api.saveProfileVersion({
        id: target.id,
        languageCode: target.languageCode,
        languageName: target.languageName,
        isPrimary: true,
        profile: target.profile,
      });
      await refreshProfiles();
      notify(`${target.languageName} set as your primary profile.`);
    } catch (err) {
      notify(formatApiError(err), "error");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleDeleteProfile = async (record: ProfileRecord) => {
    try {
      await api.deleteProfileVersion(record.id);
      const [remaining] = await Promise.all([
        refreshProfiles(),
        refreshGeneralCvs(),
      ]);
      if (activeProfileId === record.id) {
        const next = remaining.find((p) => p.isPrimary) ?? remaining[0] ?? null;
        setActiveProfileId(next?.id ?? null);
      }
      notify(`Deleted ${record.languageName} profile.`);
    } catch (err) {
      notify(formatApiError(err), "error");
    }
  };

  const handleOpenProfileByLanguage = (languageCode?: string) => {
    if (languageCode) {
      const match = profiles.find(
        (p) => p.languageCode.toLowerCase() === languageCode.toLowerCase()
      );
      if (match) {
        setActiveProfileId(match.id);
      }
    }
    setRoute("profile");
  };

  const handleOpenGeneralCvByLanguage = (languageCode?: string) => {
    if (languageCode) {
      void generalCv.handleSelectProfileLanguage(languageCode, true);
    }
    setRoute("general-cv");
  };

  const handleOpenAddProfileLanguage = () => {
    setRoute("profile");
    setOpenAddLanguageRequest((n) => n + 1);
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
            profile={generalCv.activeProfile}
            profiles={profiles}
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
            onDocumentChange={generalCv.handleDocumentChange}
            onSelectProfileLanguage={generalCv.handleSelectProfileLanguage}
            onSwitchHeadersLanguage={generalCv.handleSwitchHeadersLanguage}
            onOpenAddProfileLanguage={handleOpenAddProfileLanguage}
            onResetToProfile={generalCv.handleResetToProfile}
            onLayoutChange={generalCv.setLayoutId}
            onPageSizeChange={generalCv.setPageSize}
            onOpenProfile={handleOpenProfileByLanguage}
            onImportCv={() => {
              handleOpenProfileByLanguage(generalCv.activeLanguageCode);
              openImportModal("file");
            }}
            onOpenTemplates={() => setRoute("templates")}
            onNotify={notify}
          />
        ) : route === "profile" ? (
          <ProfileView
            profile={activeProfile}
            profiles={profiles}
            activeProfileId={activeProfileRecord?.id ?? null}
            activeLanguageCode={activeProfileLanguageCode}
            activeLanguageName={activeProfileLanguageName}
            saving={savingProfile}
            activeProviderId={settings.activeProviderId}
            providers={providers}
            providerConfigs={settings.providerConfigs}
            keyStatuses={keyStatuses}
            oauthStatuses={oauthStatuses}
            openAddLanguageRequest={openAddLanguageRequest}
            onSave={(next) => handleSaveProfile(next)}
            onSelectProfile={setActiveProfileId}
            onCreateLanguageProfile={handleCreateLanguageProfile}
            onTranslateCurrentProfile={handleTranslateCurrentProfile}
            onChangeProfileLanguageLabel={handleChangeProfileLanguageLabel}
            onSetPrimaryProfile={handleSetPrimaryProfile}
            onDeleteProfile={handleDeleteProfile}
            onOpenImport={openImportModal}
            onOpenGeneralCv={handleOpenGeneralCvByLanguage}
            onGoToSettings={() => setRoute("settings")}
          />
        ) : route === "templates" ? (
          <TemplatesView
            profile={primaryProfileRecord?.profile ?? profile}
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
        profile={primaryProfileRecord?.profile ?? profile}
        profiles={profiles}
        savedGeneralCvs={savedGeneralCvs}
        activeProviderId={settings.activeProviderId}
        defaultLayoutId={settings.defaultLayoutId}
        providers={providers}
        providerConfigs={settings.providerConfigs}
        keyStatuses={keyStatuses}
        oauthStatuses={oauthStatuses}
        profileReady={profileReady}
        onClose={() => setTailorModalOpen(false)}
        onSaveProfile={handleSaveProfile}
        onGoToProfile={handleOpenProfileByLanguage}
        onAddProfileLanguage={handleOpenAddProfileLanguage}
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
        targetLanguageName={profiles.length > 1 ? activeProfileLanguageName : null}
        existingProfile={activeProfile}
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
