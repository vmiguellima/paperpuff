import { useEffect, useState } from "react";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import {
  IconClipboard,
  IconDownload,
  IconSparkles,
  IconUpload,
} from "../../components/Icons";
import type {
  ApiKeyStatus,
  CvLabels,
  OAuthAccountStatus,
  ProfileRecord,
  ProviderConfig,
  ProviderMetadata,
  UserProfile,
} from "../../types/domain";
import { hasExportableProfileContent } from "../cv/cvDocumentBuilder";
import { getDisplayLanguageName } from "../cv/cvLanguages";
import { ContactSection } from "./ContactSection";
import { CustomSectionsSection } from "./CustomSectionsSection";
import { EducationSection } from "./EducationSection";
import { ExperienceSection } from "./ExperienceSection";
import type { ImportInitialTab } from "./ImportProfileModal";
import { LanguagesSection } from "./LanguagesSection";
import { ProfileLanguageMenu } from "./ProfileLanguageMenu";
import {
  ProfileLanguageModal,
  type ProfileLanguageModalMode,
  type ProfileLanguageModalResult,
} from "./ProfileLanguageModal";
import { hasAnyProfileData } from "./profileMerge";
import { SkillsSection } from "./SkillsSection";

type ProfileTab =
  | "contact"
  | "experience"
  | "custom"
  | "education"
  | "skills"
  | "languages";

interface ProfileViewProps {
  profile: UserProfile;
  profiles?: ProfileRecord[];
  activeProfileId?: string | null;
  activeLanguageCode?: string;
  activeLanguageName?: string;
  saving: boolean;
  activeProviderId?: string;
  providers?: ProviderMetadata[];
  providerConfigs?: Record<string, ProviderConfig>;
  keyStatuses?: ApiKeyStatus[];
  oauthStatuses?: OAuthAccountStatus[];
  openAddLanguageRequest?: number;
  onSave: (profile: UserProfile) => Promise<void>;
  onSelectProfile?: (id: string) => void;
  onCreateLanguageProfile?: (params: {
    profile: UserProfile;
    languageCode: string;
    languageName: string;
    suggestedLabels?: CvLabels | null;
    action: "ai" | "copy" | "blank";
    providerUsed?: string;
  }) => Promise<void> | void;
  onTranslateCurrentProfile?: (params: {
    profile: UserProfile;
    languageCode: string;
    languageName: string;
    suggestedLabels?: CvLabels | null;
    providerUsed?: string;
  }) => Promise<void> | void;
  onChangeProfileLanguageLabel?: (
    languageCode: string,
    languageName: string
  ) => Promise<void> | void;
  onSetPrimaryProfile?: (id: string) => Promise<void> | void;
  onDeleteProfile?: (record: ProfileRecord) => Promise<void> | void;
  onOpenImport: (initialTab: ImportInitialTab) => void;
  onOpenGeneralCv?: (languageCode?: string) => void;
  onGoToSettings?: () => void;
}

export function ProfileView({
  profile,
  profiles = [],
  activeProfileId = null,
  activeLanguageCode = "en",
  activeLanguageName,
  saving,
  activeProviderId,
  providers = [],
  providerConfigs = {},
  keyStatuses = [],
  oauthStatuses = [],
  openAddLanguageRequest = 0,
  onSave,
  onSelectProfile,
  onCreateLanguageProfile,
  onTranslateCurrentProfile,
  onChangeProfileLanguageLabel,
  onSetPrimaryProfile,
  onDeleteProfile,
  onOpenImport,
  onOpenGeneralCv,
  onGoToSettings,
}: ProfileViewProps) {
  const [draft, setDraft] = useState<UserProfile>(profile);
  const [activeTab, setActiveTab] = useState<ProfileTab>("contact");
  const [dirty, setDirty] = useState(false);
  const [languageModalMode, setLanguageModalMode] =
    useState<ProfileLanguageModalMode | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProfileRecord | null>(null);

  const effectiveLangCode = activeLanguageCode || "en";
  const effectiveLangName =
    activeLanguageName?.trim() || getDisplayLanguageName(effectiveLangCode);

  useEffect(() => {
    setDraft(profile);
    setDirty(false);
  }, [profile, activeProfileId]);

  useEffect(() => {
    if (openAddLanguageRequest > 0) {
      setLanguageModalMode("add-language");
    }
  }, [openAddLanguageRequest]);

  const updateDraft = (updater: (prev: UserProfile) => UserProfile) => {
    setDraft((prev) => updater(prev));
    setDirty(true);
  };

  const handleSave = async () => {
    await onSave(draft);
    setDirty(false);
  };

  const handleSelectProfile = async (id: string) => {
    if (!onSelectProfile || id === activeProfileId) return;
    if (dirty) {
      try {
        await handleSave();
      } catch {
        return;
      }
    }
    onSelectProfile(id);
  };

  const handleExportGeneralCv = async () => {
    if (!onOpenGeneralCv) return;
    if (dirty) {
      try {
        await handleSave();
      } catch {
        return;
      }
    }
    onOpenGeneralCv(effectiveLangCode);
  };

  const handleOpenLanguageModal = async (mode: ProfileLanguageModalMode) => {
    if (dirty) {
      try {
        await handleSave();
      } catch {
        return;
      }
    }
    setLanguageModalMode(mode);
  };

  const handleLanguageModalComplete = async (result: ProfileLanguageModalResult) => {
    if (result.action === "retag" && onChangeProfileLanguageLabel) {
      await onChangeProfileLanguageLabel(result.languageCode, result.languageName);
    } else if (languageModalMode === "add-language" && onCreateLanguageProfile) {
      await onCreateLanguageProfile({
        profile: result.profile,
        languageCode: result.languageCode,
        languageName: result.languageName,
        suggestedLabels: result.suggestedLabels,
        action: result.action === "retag" ? "copy" : result.action,
        providerUsed: result.providerUsed,
      });
    } else if (onTranslateCurrentProfile) {
      await onTranslateCurrentProfile({
        profile: result.profile,
        languageCode: result.languageCode,
        languageName: result.languageName,
        suggestedLabels: result.suggestedLabels,
        providerUsed: result.providerUsed,
      });
    } else {
      await onSave(result.profile);
    }
  };

  const handleConfirmDeleteProfile = async () => {
    const target = deleteTarget;
    setDeleteTarget(null);
    if (target && onDeleteProfile) {
      await onDeleteProfile(target);
    }
  };

  const isEmpty = !hasAnyProfileData(draft);
  const canExportGeneralCv = hasExportableProfileContent(draft);
  const customSections = draft.customSections ?? [];
  const showLanguageMenu = Boolean(
    onCreateLanguageProfile || onSelectProfile || profiles.length > 0
  );

  const tabs: { id: ProfileTab; label: string; count?: number }[] = [
    { id: "contact", label: "Contact & Summary" },
    { id: "experience", label: "Experience", count: draft.experiences.length },
    { id: "custom", label: "Custom Sections", count: customSections.length },
    { id: "education", label: "Education", count: draft.education.length },
    { id: "skills", label: "Skills", count: draft.skills.length },
    { id: "languages", label: "Languages", count: draft.languages.length },
  ];

  return (
    <>
      <header className="page-header">
        <div className="page-header-text">
          <h1>Profile</h1>
          <p>
            Your master career record - stored securely on this device and used as the sole factual source for tailored and general CVs.
          </p>
        </div>
        <div className="page-header-actions">
          {dirty && <span className="text-muted">Unsaved changes</span>}
          {showLanguageMenu && (
            <ProfileLanguageMenu
              currentLanguageCode={effectiveLangCode}
              currentLanguageName={effectiveLangName}
              profiles={profiles}
              activeProfileId={activeProfileId}
              canTranslate={!isEmpty}
              onSelectProfile={(id) => {
                void handleSelectProfile(id);
              }}
              onSetPrimaryProfile={
                onSetPrimaryProfile
                  ? (id) => {
                      void onSetPrimaryProfile(id);
                    }
                  : undefined
              }
              onDeleteProfile={
                onDeleteProfile ? (record) => setDeleteTarget(record) : undefined
              }
              onOpenAddLanguage={
                onCreateLanguageProfile
                  ? () => {
                      void handleOpenLanguageModal("add-language");
                    }
                  : undefined
              }
              onOpenTranslateModal={
                onTranslateCurrentProfile
                  ? () => {
                      void handleOpenLanguageModal("translate-current");
                    }
                  : undefined
              }
              onOpenChangeLabelModal={
                onChangeProfileLanguageLabel
                  ? () => {
                      void handleOpenLanguageModal("change-label");
                    }
                  : undefined
              }
            />
          )}
          <button
            type="button"
            id="import-cv-btn"
            className="btn"
            onClick={() => onOpenImport("file")}
          >
            <IconUpload size={15} />
            Prefill from CV
          </button>
          {onOpenGeneralCv && (
            <button
              type="button"
              id="profile-export-cv-btn"
              className="btn"
              onClick={handleExportGeneralCv}
              disabled={saving || !canExportGeneralCv}
              title={
                !canExportGeneralCv
                  ? "Add your name, summary, or at least one entry to export a general-purpose CV"
                  : dirty
                    ? "Save your profile changes and open General CV"
                    : "Preview and export a general-purpose CV from your profile"
              }
            >
              <IconDownload size={15} />
              Export CV
            </button>
          )}
          <button
            type="button"
            id="save-profile-btn"
            className="btn btn-primary"
            onClick={handleSave}
            disabled={saving || !dirty}
          >
            {saving ? "Saving…" : "Save profile"}
          </button>
        </div>
      </header>

      <div className="tabs-bar" role="tablist" aria-label="Profile sections">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className="tab-btn"
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
            {typeof tab.count === "number" ? ` (${tab.count})` : ""}
          </button>
        ))}
      </div>

      <div className="page-scroll">
        <div className="content-narrow">
          {isEmpty && (
            <section className="prefill-hero" aria-label="Quick-start profile prefill">
              <div className="prefill-hero-head">
                <div>
                  <div className="prefill-hero-title">
                    <h2>
                      {profiles.length > 1
                        ? `Prefill your ${effectiveLangName} profile from a CV`
                        : "Skip typing - prefill from an existing CV"}
                    </h2>
                    <span className="prefill-hero-badge">
                      <IconSparkles size={12} />
                      Fast setup
                    </span>
                  </div>
                  <p className="text-muted" style={{ marginTop: 4 }}>
                    Upload a PDF, Word (.docx), or text CV - or paste your resume. You&apos;ll review every extracted item before saving.
                  </p>
                </div>
              </div>

              <div className="prefill-choice-grid">
                <button
                  type="button"
                  id="quick-import-file-btn"
                  className="prefill-choice-btn"
                  onClick={() => onOpenImport("file")}
                >
                  <span className="prefill-choice-icon" aria-hidden="true">
                    <IconUpload size={17} />
                  </span>
                  <span>
                    <span className="prefill-choice-title">Upload CV file</span>
                    <span className="prefill-choice-sub">
                      Drop or select a PDF, DOCX, TXT, or Markdown file
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  id="quick-import-paste-btn"
                  className="prefill-choice-btn"
                  onClick={() => onOpenImport("paste")}
                >
                  <span className="prefill-choice-icon" aria-hidden="true">
                    <IconClipboard size={17} />
                  </span>
                  <span>
                    <span className="prefill-choice-title">Paste CV text</span>
                    <span className="prefill-choice-sub">
                      Copy from Google Docs, LinkedIn, or any document
                    </span>
                  </span>
                </button>
              </div>
            </section>
          )}

          {activeTab === "contact" && (
            <ContactSection
              contact={draft.contact}
              summary={draft.summary}
              onContactChange={(contact) => updateDraft((p) => ({ ...p, contact }))}
              onSummaryChange={(summary) => updateDraft((p) => ({ ...p, summary }))}
            />
          )}
          {activeTab === "experience" && (
            <ExperienceSection
              items={draft.experiences}
              onChange={(experiences) => updateDraft((p) => ({ ...p, experiences }))}
            />
          )}
          {activeTab === "custom" && (
            <CustomSectionsSection
              sections={customSections}
              onChange={(nextCustom) =>
                updateDraft((p) => ({ ...p, customSections: nextCustom }))
              }
            />
          )}
          {activeTab === "education" && (
            <EducationSection
              items={draft.education}
              onChange={(education) => updateDraft((p) => ({ ...p, education }))}
            />
          )}
          {activeTab === "skills" && (
            <SkillsSection
              items={draft.skills}
              onChange={(skills) => updateDraft((p) => ({ ...p, skills }))}
            />
          )}
          {activeTab === "languages" && (
            <LanguagesSection
              items={draft.languages}
              onChange={(languages) => updateDraft((p) => ({ ...p, languages }))}
            />
          )}
        </div>
      </div>

      <ProfileLanguageModal
        open={languageModalMode !== null}
        mode={languageModalMode ?? "add-language"}
        sourceProfile={draft}
        currentLanguageCode={effectiveLangCode}
        currentLanguageName={effectiveLangName}
        existingLanguageCodes={profiles.map((p) => p.languageCode)}
        activeProviderId={activeProviderId}
        providers={providers}
        providerConfigs={providerConfigs}
        keyStatuses={keyStatuses}
        oauthStatuses={oauthStatuses}
        onClose={() => setLanguageModalMode(null)}
        onGoToSettings={onGoToSettings}
        onComplete={handleLanguageModalComplete}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title={
          deleteTarget
            ? `Delete ${deleteTarget.languageName} profile?`
            : "Delete profile?"
        }
        message={
          deleteTarget
            ? `This permanently removes your ${deleteTarget.languageName} profile and its paired ${deleteTarget.languageName} General CV from this device. Existing tailored applications will not be affected.`
            : "This permanently removes this language profile from your device."
        }
        confirmLabel="Delete profile"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDeleteProfile}
      />
    </>
  );
}
