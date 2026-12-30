import { useMemo, useState } from "react";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { EmptyState } from "../../components/EmptyState";
import { IconFileText, IconPlus, IconTrash } from "../../components/Icons";
import { Select } from "../../components/Select";
import {
  APPLICATION_STATUS_OPTIONS,
  type ApplicationStatus,
  type ApplicationSummary,
} from "../../types/domain";

interface ApplicationsViewProps {
  applications: ApplicationSummary[];
  profileReady: boolean;
  onNewApplication: () => void;
  onOpenGeneralCv?: () => void;
  onOpenProfile: () => void;
  onImportCv: () => void;
  onSelectApplication: (id: string) => void;
  onStatusChange: (id: string, status: ApplicationStatus) => Promise<void>;
  onDeleteApplication: (id: string) => Promise<void>;
}

export function ApplicationsView({
  applications,
  profileReady,
  onNewApplication,
  onOpenGeneralCv,
  onOpenProfile,
  onImportCv,
  onSelectApplication,
  onStatusChange,
  onDeleteApplication,
}: ApplicationsViewProps) {
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | "all">("all");
  const [query, setQuery] = useState("");
  const [pendingDelete, setPendingDelete] = useState<ApplicationSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const showLanguageBadges = useMemo(() => {
    const langs = new Set(
      applications
        .map((a) => a.language?.trim().toLowerCase())
        .filter((code): code is string => Boolean(code))
    );
    if (langs.size > 1) return true;
    return Array.from(langs).some((code) => code !== "en");
  }, [applications]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return applications.filter((app) => {
      if (statusFilter !== "all" && app.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        app.jobTitle.toLowerCase().includes(q) ||
        app.company.toLowerCase().includes(q) ||
        app.location.toLowerCase().includes(q)
      );
    });
  }, [applications, statusFilter, query]);

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await onDeleteApplication(pendingDelete.id);
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <header className="page-header">
        <div className="page-header-text">
          <h1>Applications</h1>
          <p>
            Tailor role-specific CVs from job URLs and track every application in one place.
          </p>
        </div>
        <div className="page-header-actions">
          {onOpenGeneralCv && (
            <button
              type="button"
              id="open-general-cv-btn"
              className="btn"
              onClick={onOpenGeneralCv}
            >
              <IconFileText size={15} />
              General CV
            </button>
          )}
          <button
            type="button"
            id="new-application-btn"
            className="btn btn-primary"
            onClick={onNewApplication}
          >
            <IconPlus />
            New application
          </button>
        </div>
      </header>

      <div className="page-scroll">
        {!profileReady && (
          <div className="notice notice-warning" style={{ marginBottom: 20 }}>
            <strong>Start by setting up your Profile.</strong>
            <span>
              Prefill in seconds from an existing CV file or pasted text, or fill in your experience, education, skills, and languages manually.
            </span>
            <div className="row-inline" style={{ marginTop: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={onImportCv}
              >
                Prefill from existing CV
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={onOpenProfile}
              >
                Fill in manually
              </button>
            </div>
          </div>
        )}

        {applications.length === 0 ? (
          <EmptyState
            title="No applications yet"
            description="Paste a job vacancy URL to create your first tailored CV, or export a general-purpose CV directly from your Profile."
            action={
              <div className="row-inline" style={{ justifyContent: "center", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={onNewApplication}
                >
                  <IconPlus />
                  Create your first tailored CV
                </button>
                {onOpenGeneralCv && (
                  <button
                    type="button"
                    className="btn"
                    onClick={onOpenGeneralCv}
                  >
                    <IconFileText size={15} />
                    Export General CV
                  </button>
                )}
              </div>
            }
          />
        ) : (
          <>
            <div className="filter-bar">
              <div className="filter-pills" role="group" aria-label="Filter by status">
                <button
                  type="button"
                  className="filter-pill"
                  aria-pressed={statusFilter === "all"}
                  onClick={() => setStatusFilter("all")}
                >
                  All ({applications.length})
                </button>
                {APPLICATION_STATUS_OPTIONS.map((opt) => {
                  const count = applications.filter((a) => a.status === opt.value).length;
                  if (count === 0 && statusFilter !== opt.value) return null;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      className="filter-pill"
                      aria-pressed={statusFilter === opt.value}
                      onClick={() => setStatusFilter(opt.value)}
                    >
                      {opt.label} ({count})
                    </button>
                  );
                })}
              </div>

              <div className="applications-search-wrap">
                <label htmlFor="applications-search" className="sr-only">
                  Search applications
                </label>
                <input
                  id="applications-search"
                  className="input input-sm"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search role or company…"
                />
              </div>
            </div>

            {filtered.length === 0 ? (
              <EmptyState
                title="No matching applications"
                description="Try clearing your search or selecting another status filter."
              />
            ) : (
              <div className="app-table-wrap">
                <table className="app-table">
                  <thead>
                    <tr>
                      <th scope="col">Role & Company</th>
                      <th scope="col">Date</th>
                      <th scope="col">Status</th>
                      <th scope="col" style={{ textAlign: "right" }}>
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((app) => (
                      <tr key={app.id}>
                        <td>
                          <div className="row-inline" style={{ gap: 6, flexWrap: "wrap" }}>
                            <button
                              type="button"
                              className="row-title-btn"
                              onClick={() => onSelectApplication(app.id)}
                            >
                              {app.jobTitle || "Untitled Role"}
                            </button>
                            {showLanguageBadges && app.language && (
                              <span
                                className="app-lang-badge"
                                title={`CV language: ${app.language.toUpperCase()}`}
                              >
                                {app.language.toUpperCase()}
                              </span>
                            )}
                          </div>
                          <div className="entry-meta">
                            {[app.company, app.location].filter(Boolean).join(" · ") ||
                              "No company specified"}
                          </div>
                        </td>
                        <td className="entry-meta" style={{ whiteSpace: "nowrap" }}>
                          {app.appliedDate}
                        </td>
                        <td>
                          <Select
                            size="sm"
                            className="app-status-select"
                            ariaLabel={`Application status for ${app.jobTitle}`}
                            value={app.status}
                            onValueChange={(value) =>
                              onStatusChange(app.id, value as ApplicationStatus)
                            }
                            options={APPLICATION_STATUS_OPTIONS}
                          />
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <div className="row-inline" style={{ justifyContent: "flex-end" }}>
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => onSelectApplication(app.id)}
                            >
                              Open CV
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-icon"
                              onClick={() => setPendingDelete(app)}
                              aria-label={`Delete application for ${app.jobTitle}`}
                            >
                              <IconTrash />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete application?"
        message={`This removes "${pendingDelete?.jobTitle ?? ""}" and its tailored CV snapshot. Your master Profile will remain untouched.`}
        confirmLabel="Delete"
        danger
        busy={deleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
    </>
  );
}
