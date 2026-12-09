import { useState } from "react";
import { EmptyState } from "../../components/EmptyState";
import { IconRefresh, IconUpload, IconUser } from "../../components/Icons";
import {
  api,
  buildGeneralCvPdfFilename,
  formatApiError,
} from "../../services/api";
import type {
  CustomCvTemplate,
  CvDocument,
  PageSize,
  UserProfile,
} from "../../types/domain";
import { CvEditorPanel } from "../applications/CvEditorPanel";
import { CvPreviewPanel } from "../applications/CvPreviewPanel";
import { hasExportableProfileContent } from "./generalCvBuilder";

interface GeneralCvViewProps {
  profile: UserProfile;
  document: CvDocument;
  isCustomized: boolean;
  profileOutOfSync: boolean;
  layoutId: string;
  pageSize: PageSize;
  customTemplates?: CustomCvTemplate[];
  onDocumentChange: (next: CvDocument) => void;
  onResetToProfile: () => void;
  onLayoutChange: (layoutId: string) => void;
  onPageSizeChange: (pageSize: PageSize) => void;
  onOpenProfile: () => void;
  onImportCv: () => void;
  onOpenTemplates?: () => void;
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
  onDocumentChange,
  onResetToProfile,
  onLayoutChange,
  onPageSizeChange,
  onOpenProfile,
  onImportCv,
  onOpenTemplates,
  onNotify,
}: GeneralCvViewProps) {
  const [exporting, setExporting] = useState(false);
  const hasContent = hasExportableProfileContent(profile);

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      const fileName = buildGeneralCvPdfFilename(document.contact.fullName);
      const savedPath = await api.exportCvPdf(
        document,
        layoutId,
        pageSize,
        fileName,
        "Export General CV as PDF"
      );
      if (savedPath) {
        onNotify(`Exported general CV PDF to ${savedPath}`);
      }
    } catch (err) {
      onNotify(formatApiError(err), "error");
    } finally {
      setExporting(false);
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
          {hasContent && isCustomized && (
            <button
              type="button"
              id="reset-general-cv-btn"
              className="btn btn-sm"
              onClick={onResetToProfile}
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
              <div className="row-inline" style={{ justifyContent: "center" }}>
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
                      onClick={onResetToProfile}
                    >
                      <IconRefresh size={13} />
                      Sync from Profile
                    </button>
                  </div>
                </div>
              ) : (
                <div className="notice" style={{ marginBottom: 16 }}>
                  <span>
                    Built from your saved Profile. Toggle entries, reorder items, or adjust wording here without overwriting your master Profile.
                  </span>
                </div>
              )}

              <CvEditorPanel
                cv={document}
                mode="general"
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
    </>
  );
}
