import { useState } from "react";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { EmptyState } from "../../components/EmptyState";
import { IconRefresh, IconUpload, IconUser } from "../../components/Icons";
import { buildGeneralCvPdfFilename } from "../../services/api";
import type {
  ApiKeyStatus,
  CustomCvTemplate,
  CvDocument,
  GeneralCvRecord,
  OAuthAccountStatus,
  PageSize,
  ProviderConfig,
  ProviderMetadata,
  UserProfile,
} from "../../types/domain";
import { CvEditorPanel } from "../cv/CvEditorPanel";
import { CvLanguageMenu } from "../cv/CvLanguageMenu";
import {
  CvLanguageModal,
  type CvLanguageModalMode,
} from "../cv/CvLanguageModal";
import {
  applyLanguagePresetToDocument,
  getLanguageCode,
} from "../cv/cvLanguages";
import { CvPreviewPanel } from "../cv/CvPreviewPanel";
import { hasExportableProfileContent } from "../cv/cvDocumentBuilder";
import { usePdfExport } from "../cv/usePdfExport";

type ResetConfirmReason = "reset" | "sync";

interface GeneralCvViewProps {
  profile: UserProfile;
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
  activeProviderId?: string;
  providers?: ProviderMetadata[];
  providerConfigs?: Record<string, ProviderConfig>;
  keyStatuses?: ApiKeyStatus[];
  oauthStatuses?: OAuthAccountStatus[];
  onDocumentChange: (next: CvDocument) => void;
  onSwitchHeadersLanguage?: (languageCode: string, languageName: string) => void;
  onCreateLanguageVersion?: (params: {
    document: CvDocument;
    languageCode: string;
    languageName: string;
    usedAi: boolean;
    providerUsed?: string;
  }) => Promise<void> | void;
  onTranslateCurrentVersion?: (params: {
    document: CvDocument;
    languageCode: string;
    languageName: string;
    usedAi: boolean;
    providerUsed?: string;
  }) => Promise<void> | void;
  onSelectVersion?: (id: string) => void;
  onDeleteVersion?: (version: GeneralCvRecord) => Promise<void> | void;
  onResetToProfile: () => void;
  onLayoutChange: (layoutId: string) => void;
  onPageSizeChange: (pageSize: PageSize) => void;
  onOpenProfile: () => void;
  onImportCv: () => void;
  onOpenTemplates?: () => void;
  onGoToSettings?: () => void;
  onNotify: (message: string, tone?: "info" | "error") => void;
}

export function GeneralCvView({
  profile,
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
  activeProviderId,
  providers = [],
  providerConfigs = {},
  keyStatuses = [],
  oauthStatuses = [],
  onDocumentChange,
  onSwitchHeadersLanguage,
  onCreateLanguageVersion,
  onTranslateCurrentVersion,
  onSelectVersion,
  onDeleteVersion,
  onResetToProfile,
  onLayoutChange,
  onPageSizeChange,
  onOpenProfile,
  onImportCv,
  onOpenTemplates,
  onGoToSettings,
  onNotify,
}: GeneralCvViewProps) {
  const { exporting, exportPdf } = usePdfExport(onNotify);
  const [confirmReason, setConfirmReason] = useState<ResetConfirmReason | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<GeneralCvRecord | null>(null);
  const [languageModalMode, setLanguageModalMode] =
    useState<CvLanguageModalMode | null>(null);
  const [labelsPanelRequest, setLabelsPanelRequest] = useState(0);

  const hasContent = hasExportableProfileContent(profile);
  const effectiveLangCode = activeLanguageCode ?? getLanguageCode(document.language);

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

  const handleConfirmDeleteVersion = async () => {
    const target = deleteTarget;
    setDeleteTarget(null);
    if (target && onDeleteVersion) {
      await onDeleteVersion(target);
    }
  };

  const handleSwitchHeaders = (code: string, name: string) => {
    if (onSwitchHeadersLanguage) {
      onSwitchHeadersLanguage(code, name);
    } else {
      onDocumentChange(applyLanguagePresetToDocument(document, code));
      onNotify(`CV headers switched to ${name}.`);
    }
  };

  const handleLanguageModalComplete = async (result: {
    document: CvDocument;
    languageCode: string;
    languageName: string;
    usedAi: boolean;
    providerUsed?: string;
  }) => {
    if (languageModalMode === "add-version" && onCreateLanguageVersion) {
      await onCreateLanguageVersion(result);
    } else if (onTranslateCurrentVersion) {
      await onTranslateCurrentVersion(result);
    } else {
      onDocumentChange(result.document);
    }
  };

  return (
    <>
      <header className="page-header no-print">
        <div className="page-header-text">
          <h1>General CV</h1>
          <p>
            Preview, curate, and export a general-purpose CV directly from your master Profile - no target job required.
          </p>
        </div>

        <div className="page-header-actions">
          {saving && (
            <span className="text-muted" style={{ fontSize: 12 }}>
              Saving…
            </span>
          )}
          {hasContent && (
            <CvLanguageMenu
              currentLanguage={document.language ?? effectiveLangCode}
              currentLanguageName={activeLanguageName}
              savedVersions={savedVersions}
              activeVersionId={activeVersionId}
              onSelectVersion={onSelectVersion}
              onDeleteVersion={
                onDeleteVersion ? (version) => setDeleteTarget(version) : undefined
              }
              onSwitchHeadersLanguage={handleSwitchHeaders}
              onOpenAddLanguage={
                onCreateLanguageVersion
                  ? () => setLanguageModalMode("add-version")
                  : undefined
              }
              onOpenTranslateModal={() => setLanguageModalMode("translate-current")}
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
            onClick={onOpenProfile}
          >
            <IconUser size={14} />
            Edit Profile
          </button>
        </div>
      </header>

      {!hasContent ? (
        <div className="page-scroll">
          <EmptyState
            title="Set up your Profile to export a General CV"
            description="Your General CV is generated directly from your saved Profile with zero AI or job URL required. Prefill from an existing resume or enter your details manually to preview and export a clean PDF."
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
                  onClick={onOpenProfile}
                >
                  Edit Profile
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
                  <strong>Your master Profile was updated.</strong>
                  <span>
                    Sync now to pull in your latest saved Profile entries (this resets local export tweaks).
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
                    Built from your saved Profile. Toggle entries, reorder items, or adjust headers and wording here without overwriting your master Profile.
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

      <CvLanguageModal
        open={languageModalMode !== null}
        mode={languageModalMode ?? "add-version"}
        sourceDocument={document}
        existingLanguageCodes={savedVersions.map((v) => v.languageCode)}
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
        open={confirmReason !== null}
        title={
          confirmReason === "sync"
            ? "Sync General CV from Profile?"
            : "Reset General CV to Profile?"
        }
        message={
          confirmReason === "sync"
            ? "Pulling in your latest saved Profile will discard your local edits in General CV (reworded highlights, toggled entries, and custom ordering). Your master Profile will not be modified."
            : "This will discard your local edits in General CV (reworded highlights, toggled entries, and custom ordering) and restore the entries from your saved Profile."
        }
        confirmLabel={
          confirmReason === "sync" ? "Sync from Profile" : "Reset to Profile"
        }
        danger
        onCancel={() => setConfirmReason(null)}
        onConfirm={handleConfirmReset}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title={
          deleteTarget
            ? `Delete ${deleteTarget.languageName} General CV?`
            : "Delete General CV?"
        }
        message="This permanently removes this saved language version from your device. Your master Profile and other language versions will not be affected."
        confirmLabel="Delete version"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDeleteVersion}
      />
    </>
  );
}
