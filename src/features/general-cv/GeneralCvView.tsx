import { useState } from "react";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { EmptyState } from "../../components/EmptyState";
import { IconRefresh, IconUpload, IconUser } from "../../components/Icons";
import { buildGeneralCvPdfFilename } from "../../services/api";
import type {
  CustomCvTemplate,
  CvDocument,
  GeneralCvRecord,
  PageSize,
  ProfileRecord,
  UserProfile,
} from "../../types/domain";
import { CvEditorPanel } from "../cv/CvEditorPanel";
import { CvLanguageMenu } from "../cv/CvLanguageMenu";
import {
  applyLanguagePresetToDocument,
  getDisplayLanguageName,
  getLanguageCode,
} from "../cv/cvLanguages";
import { CvPreviewPanel } from "../cv/CvPreviewPanel";
import { hasExportableProfileContent } from "../cv/cvDocumentBuilder";
import { usePdfExport } from "../cv/usePdfExport";

type ResetConfirmReason = "reset" | "sync";

interface GeneralCvViewProps {
  profile: UserProfile;
  profiles?: ProfileRecord[];
  document: CvDocument;
  isCustomized: boolean;
  profileOutOfSync: boolean;
  layoutId: string;
  pageSize: PageSize;
  customTemplates?: CustomCvTemplate[];
  savedVersions?: GeneralCvRecord[];
  activeVersionId?: string | null;
  activeLanguageCode?: string;
  activeLanguageName?: string;
  saving?: boolean;
  onDocumentChange: (next: CvDocument) => void;
  onSelectProfileLanguage?: (languageCode: string) => Promise<void> | void;
  onSwitchHeadersLanguage?: (languageCode: string, languageName: string) => void;
  onOpenAddProfileLanguage?: () => void;
  onResetToProfile: () => void;
  onLayoutChange: (layoutId: string) => void;
  onPageSizeChange: (pageSize: PageSize) => void;
  onOpenProfile: (languageCode?: string) => void;
  onImportCv: () => void;
  onOpenTemplates?: () => void;
  onNotify: (message: string, tone?: "info" | "error") => void;
}

export function GeneralCvView({
  profile,
  profiles = [],
  document,
  isCustomized,
  profileOutOfSync,
  layoutId,
  pageSize,
  customTemplates = [],
  savedVersions = [],
  activeVersionId = null,
  activeLanguageCode,
  activeLanguageName,
  saving = false,
  onDocumentChange,
  onSelectProfileLanguage,
  onSwitchHeadersLanguage,
  onOpenAddProfileLanguage,
  onResetToProfile,
  onLayoutChange,
  onPageSizeChange,
  onOpenProfile,
  onImportCv,
  onOpenTemplates,
  onNotify,
}: GeneralCvViewProps) {
  const { exporting, exportPdf } = usePdfExport(onNotify);
  const [confirmReason, setConfirmReason] = useState<ResetConfirmReason | null>(null);
  const [labelsPanelRequest, setLabelsPanelRequest] = useState(0);

  const hasContent = hasExportableProfileContent(profile);
  const anyProfileHasContent =
    hasContent || profiles.some((p) => hasExportableProfileContent(p.profile));
  const effectiveLangCode = activeLanguageCode ?? getLanguageCode(document.language);
  const effectiveLangName =
    activeLanguageName?.trim() || getDisplayLanguageName(effectiveLangCode);

  const handleExportPdf = async () => {
    const fileName = buildGeneralCvPdfFilename(
      document.contact.fullName,
      effectiveLangCode
    );
    await exportPdf({
      document,
      layoutId,
      pageSize,
      suggestedFileName: fileName,
      dialogTitle: "Export General CV as PDF",
      successMessage: (savedPath) => `Exported general CV PDF to ${savedPath}`,
    });
  };

  const handleConfirmReset = () => {
    setConfirmReason(null);
    onResetToProfile();
  };

  const handleSwitchHeaders = (code: string, name: string) => {
    if (onSwitchHeadersLanguage) {
      onSwitchHeadersLanguage(code, name);
    } else {
      onDocumentChange(applyLanguagePresetToDocument(document, code));
      onNotify(`CV headers switched to ${name}.`);
    }
  };

  return (
    <>
      <header className="page-header no-print">
        <div className="page-header-text">
          <h1>General CV</h1>
          <p>
            Preview, customize headers, and export a general-purpose CV from your saved language Profile - no target job required.
          </p>
        </div>

        <div className="page-header-actions">
          {saving && (
            <span className="text-muted" style={{ fontSize: 12 }}>
              Saving…
            </span>
          )}
          {anyProfileHasContent && (
            <CvLanguageMenu
              currentLanguage={effectiveLangCode}
              currentLanguageName={effectiveLangName}
              profileLanguages={profiles}
              onSelectProfileLanguage={
                onSelectProfileLanguage
                  ? (code) => {
                      void onSelectProfileLanguage(code);
                    }
                  : undefined
              }
              onOpenAddProfileLanguage={onOpenAddProfileLanguage}
              savedVersions={savedVersions}
              activeVersionId={activeVersionId}
              onSwitchHeadersLanguage={handleSwitchHeaders}
              onCustomizeHeaders={() => setLabelsPanelRequest((n) => n + 1)}
            />
          )}
          {hasContent && isCustomized && (
            <button
              type="button"
              id="reset-general-cv-btn"
              className="btn btn-sm"
              onClick={() => setConfirmReason("reset")}
            >
              <IconRefresh size={14} />
              Reset to Profile
            </button>
          )}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onOpenProfile(effectiveLangCode)}
          >
            <IconUser size={14} />
            Edit Profile
          </button>
        </div>
      </header>

      {!hasContent ? (
        <div className="page-scroll">
          <EmptyState
            title={
              profiles.length > 1
                ? `Your ${effectiveLangName} Profile is still empty`
                : "Set up your Profile to export a General CV"
            }
            description={
              profiles.length > 1
                ? `Add your details or prefill from a CV in your ${effectiveLangName} Profile, or switch to another saved Profile language above.`
                : "Your General CV is generated directly from your saved Profile with zero AI or job URL required. Prefill from an existing resume or enter your details manually to preview and export a clean PDF."
            }
            action={
              <div className="row-inline" style={{ justifyContent: "center", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={onImportCv}
                >
                  <IconUpload size={15} />
                  Prefill from existing CV
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => onOpenProfile(effectiveLangCode)}
                >
                  Edit {profiles.length > 1 ? `${effectiveLangName} ` : ""}Profile
                </button>
              </div>
            }
          />
        </div>
      ) : (
        <div className="workspace-shell">
          <section
            className="workspace-left no-print"
            aria-label="General CV content controls"
          >
            <div className="workspace-left-scroll">
              {profileOutOfSync ? (
                <div
                  className="notice notice-warning"
                  style={{ marginBottom: 16 }}
                  role="status"
                >
                  <strong>
                    {profiles.length > 1
                      ? `Your ${effectiveLangName} Profile was updated.`
                      : "Your master Profile was updated."}
                  </strong>
                  <span>
                    Sync now to pull in your latest saved Profile entries while keeping your saved section headers (resets local General CV edits).
                  </span>
                  <div style={{ marginTop: 6 }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setConfirmReason("sync")}
                    >
                      <IconRefresh size={13} />
                      Sync from Profile
                    </button>
                  </div>
                </div>
              ) : (
                <div className="notice" style={{ marginBottom: 16 }}>
                  <span>
                    Showing your saved{" "}
                    {profiles.length > 1 ? `${effectiveLangName} ` : ""}Profile.
                    Section header translations saved here are also reused automatically for new applications in this language.
                  </span>
                </div>
              )}

              <CvEditorPanel
                cv={document}
                mode="general"
                labelsPanelRequest={labelsPanelRequest}
                onChange={onDocumentChange}
              />
            </div>
          </section>

          <CvPreviewPanel
            document={document}
            layoutId={layoutId}
            customTemplates={customTemplates}
            pageSize={pageSize}
            exporting={exporting}
            onLayoutChange={onLayoutChange}
            onPageSizeChange={onPageSizeChange}
            onExportPdf={handleExportPdf}
            onOpenTemplates={onOpenTemplates}
          />
        </div>
      )}

      <ConfirmDialog
        open={confirmReason !== null}
        title={
          confirmReason === "sync"
            ? profiles.length > 1
              ? `Sync General CV from ${effectiveLangName} Profile?`
              : "Sync General CV from Profile?"
            : profiles.length > 1
              ? `Reset General CV to ${effectiveLangName} Profile?`
              : "Reset General CV to Profile?"
        }
        message={
          confirmReason === "sync"
            ? "Pulling in your latest saved Profile will discard your local edits in General CV (reworded highlights, toggled entries, and custom ordering). Your saved section headers and Profile will not be modified."
            : "This will discard your local edits in General CV (reworded highlights, toggled entries, and custom ordering) and restore the entries from your saved Profile while keeping your section headers."
        }
        confirmLabel={
          confirmReason === "sync" ? "Sync from Profile" : "Reset to Profile"
        }
        danger
        onCancel={() => setConfirmReason(null)}
        onConfirm={handleConfirmReset}
      />
    </>
  );
}
