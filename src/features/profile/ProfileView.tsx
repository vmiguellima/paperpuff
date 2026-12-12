import { useEffect, useState } from "react";
import {
  IconClipboard,
  IconDownload,
  IconSparkles,
  IconUpload,
} from "../../components/Icons";
import type { UserProfile } from "../../types/domain";
import { hasExportableProfileContent } from "../cv/cvDocumentBuilder";
import { ContactSection } from "./ContactSection";
import { CustomSectionsSection } from "./CustomSectionsSection";
import { EducationSection } from "./EducationSection";
import { ExperienceSection } from "./ExperienceSection";
import type { ImportInitialTab } from "./ImportProfileModal";
import { LanguagesSection } from "./LanguagesSection";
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
  saving: boolean;
  onSave: (profile: UserProfile) => Promise<void>;
  onOpenImport: (initialTab: ImportInitialTab) => void;
  onOpenGeneralCv?: () => void;
}

export function ProfileView({
  profile,
  saving,
  onSave,
  onOpenImport,
  onOpenGeneralCv,
}: ProfileViewProps) {
  const [draft, setDraft] = useState<UserProfile>(profile);
  const [activeTab, setActiveTab] = useState<ProfileTab>("contact");
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setDraft(profile);
    setDirty(false);
  }, [profile]);

  const updateDraft = (updater: (prev: UserProfile) => UserProfile) => {
    setDraft((prev) => updater(prev));
    setDirty(true);
  };

  const handleSave = async () => {
    await onSave(draft);
    setDirty(false);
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
    onOpenGeneralCv();
  };

  const isEmpty = !hasAnyProfileData(draft);
  const canExportGeneralCv = hasExportableProfileContent(draft);
  const customSections = draft.customSections ?? [];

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
                    <h2>Skip typing - prefill from an existing CV</h2>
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
    </>
  );
}
