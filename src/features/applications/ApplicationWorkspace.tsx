import { useEffect, useState } from "react";
import { IconArrowLeft } from "../../components/Icons";
import { StatusBadge } from "../../components/StatusBadge";
import { api, buildSuggestedPdfFilename, formatApiError } from "../../services/api";
import type {
  ApplicationRecord,
  ApplicationStatus,
  CustomCvTemplate,
  CvDocument,
  JobPosting,
  PageSize,
} from "../../types/domain";
import { CvEditorPanel } from "./CvEditorPanel";
import { CvPreviewPanel } from "./CvPreviewPanel";
import { GroundingPanel } from "./GroundingPanel";
import { JobDetailsPanel } from "./JobDetailsPanel";

type WorkspaceTab = "editor" | "details" | "grounding";

interface ApplicationWorkspaceProps {
  application: ApplicationRecord;
  customTemplates?: CustomCvTemplate[];
  defaultPageSize: PageSize;
  onBack: () => void;
  onUpdated: (record: ApplicationRecord) => void;
  onOpenTemplates?: () => void;
  onNotify: (message: string, tone?: "info" | "error") => void;
}

export function ApplicationWorkspace({
  application,
  customTemplates = [],
  defaultPageSize,
  onBack,
  onUpdated,
  onOpenTemplates,
  onNotify,
}: ApplicationWorkspaceProps) {
  const [tab, setTab] = useState<WorkspaceTab>("editor");
  const [cvDraft, setCvDraft] = useState<CvDocument>(application.tailoredCv);
  const [layoutId, setLayoutId] = useState<string>(application.layoutId);
  const [pageSize, setPageSize] = useState<PageSize>(defaultPageSize);

  const [jobDraft, setJobDraft] = useState<JobPosting>(application.job);
  const [statusDraft, setStatusDraft] = useState<ApplicationStatus>(application.status);
  const [dateDraft, setDateDraft] = useState<string>(application.appliedDate);
  const [notesDraft, setNotesDraft] = useState<string>(application.notes);

  const [cvDirty, setCvDirty] = useState(false);
  const [savingCv, setSavingCv] = useState(false);
  const [savingDetails, setSavingDetails] = useState(false);
  const [retailoring, setRetailoring] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    setCvDraft(application.tailoredCv);
    setLayoutId(application.layoutId);
    setJobDraft(application.job);
    setStatusDraft(application.status);
    setDateDraft(application.appliedDate);
    setNotesDraft(application.notes);
    setCvDirty(false);
  }, [application]);

  const handleSaveCv = async () => {
    setSavingCv(true);
    try {
      const updated = await api.updateApplicationCv(
        application.id,
        cvDraft,
        layoutId
      );
      onUpdated(updated);
      setCvDirty(false);
      onNotify("Tailored CV saved.");
    } catch (err) {
      onNotify(formatApiError(err), "error");
    } finally {
      setSavingCv(false);
    }
  };

  const handleSaveDetails = async () => {
    setSavingDetails(true);
    try {
      const updated = await api.updateApplicationDetails(
        application.id,
        jobDraft,
        statusDraft,
        dateDraft,
        notesDraft
      );
      onUpdated(updated);
      onNotify("Application details updated.");
    } catch (err) {
      onNotify(formatApiError(err), "error");
    } finally {
      setSavingDetails(false);
    }
  };

  const handleRetailor = async () => {
    setRetailoring(true);
    try {
      const updated = await api.retailorApplication(application.id);
      onUpdated(updated);
      onNotify("CV re-tailored from your latest Profile.");
    } catch (err) {
      onNotify(formatApiError(err), "error");
    } finally {
      setRetailoring(false);
    }
  };

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      const fileName = buildSuggestedPdfFilename(
        cvDraft.contact.fullName,
        jobDraft.company,
        jobDraft.title
      );
      const savedPath = await api.exportCvPdf(
        cvDraft,
        layoutId,
        pageSize,
        fileName
      );
      if (savedPath) {
        onNotify(`Exported PDF to ${savedPath}`);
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
        <div className="row-inline" style={{ gap: 14 }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={onBack}
            aria-label="Back to applications"
          >
            <IconArrowLeft size={14} />
            Back
          </button>
          <div className="page-header-text">
            <div className="row-inline" style={{ gap: 10 }}>
              <h1>{jobDraft.title || "Untitled Role"}</h1>
              <StatusBadge status={statusDraft} />
            </div>
            <p>
              {[jobDraft.company, jobDraft.location, `Applied ${dateDraft}`]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </div>

        <div className="page-header-actions">
          <button
            type="button"
            className="btn btn-sm"
            onClick={handleRetailor}
            disabled={retailoring}
          >
            {retailoring ? "Re-tailoring…" : "Re-tailor"}
          </button>
          <button
            type="button"
            id="save-cv-btn"
            className="btn btn-primary btn-sm"
            onClick={handleSaveCv}
            disabled={savingCv || !cvDirty}
          >
            {savingCv ? "Saving…" : cvDirty ? "Save CV changes" : "Saved"}
          </button>
        </div>
      </header>

      <div className="workspace-shell">
        <section className="workspace-left no-print" aria-label="CV editor and details">
          <div className="tabs-bar" role="tablist" aria-label="Workspace panels">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "editor"}
              className="tab-btn"
              onClick={() => setTab("editor")}
            >
              Edit CV
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "details"}
              className="tab-btn"
              onClick={() => setTab("details")}
            >
              Job & Status
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "grounding"}
              className="tab-btn"
              onClick={() => setTab("grounding")}
            >
              Fact Check ({application.groundingReport.missingRequirements.length} gaps)
            </button>
          </div>

          <div className="workspace-left-scroll">
            {tab === "editor" && (
              <CvEditorPanel
                cv={cvDraft}
                onChange={(next) => {
                  setCvDraft(next);
                  setCvDirty(true);
                }}
              />
            )}

            {tab === "details" && (
              <JobDetailsPanel
                job={jobDraft}
                status={statusDraft}
                appliedDate={dateDraft}
                notes={notesDraft}
                saving={savingDetails}
                onChange={(patch) => {
                  if (patch.job) setJobDraft(patch.job);
                  if (patch.status) setStatusDraft(patch.status);
                  if (patch.appliedDate !== undefined) setDateDraft(patch.appliedDate);
                  if (patch.notes !== undefined) setNotesDraft(patch.notes);
                }}
                onSave={handleSaveDetails}
              />
            )}

            {tab === "grounding" && (
              <GroundingPanel
                report={application.groundingReport}
                providerUsed={application.providerUsed}
              />
            )}
          </div>
        </section>

        <CvPreviewPanel
          document={cvDraft}
          layoutId={layoutId}
          customTemplates={customTemplates}
          pageSize={pageSize}
          exporting={exporting}
          onLayoutChange={(nextId) => {
            setLayoutId(nextId);
            setCvDirty(true);
          }}
          onPageSizeChange={setPageSize}
          onExportPdf={handleExportPdf}
          onOpenTemplates={onOpenTemplates}
        />
      </div>
    </>
  );
}
