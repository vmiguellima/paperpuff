"use client";

import { useMemo, useState } from "react";
import {
  DEMO_STATUS_OPTIONS,
  getStatusMeta,
  INITIAL_DEMO_APPLICATIONS,
  type DemoApplication,
  type DemoApplicationStatus,
} from "@/lib/applicationsShowcaseData";

type InspectorTab = "details" | "cv" | "factcheck";

export function ApplicationsTrackerShowcase() {
  const [applications, setApplications] = useState<DemoApplication[]>(() =>
    INITIAL_DEMO_APPLICATIONS.map((app) => ({ ...app }))
  );
  const [statusFilter, setStatusFilter] = useState<DemoApplicationStatus | "all">(
    "all"
  );
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string>(
    INITIAL_DEMO_APPLICATIONS[0].id
  );
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("details");
  const [dirty, setDirty] = useState(false);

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

  const selectedApp =
    applications.find((app) => app.id === selectedId) ?? applications[0];
  const selectedStatusMeta = getStatusMeta(selectedApp.status);

  const handleStatusChange = (id: string, nextStatus: DemoApplicationStatus) => {
    setApplications((prev) =>
      prev.map((app) => (app.id === id ? { ...app, status: nextStatus } : app))
    );
    setDirty(true);
  };

  const handleNotesChange = (id: string, nextNotes: string) => {
    setApplications((prev) =>
      prev.map((app) => (app.id === id ? { ...app, notes: nextNotes } : app))
    );
    setDirty(true);
  };

  const handleReset = () => {
    setApplications(INITIAL_DEMO_APPLICATIONS.map((app) => ({ ...app })));
    setStatusFilter("all");
    setQuery("");
    setSelectedId(INITIAL_DEMO_APPLICATIONS[0].id);
    setInspectorTab("details");
    setDirty(false);
  };

  return (
    <div
      className="tracker-window"
      aria-label="Interactive PaperPuff Application Tracker preview"
    >
      <div className="studio-chrome">
        <div className="showcase-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <span className="showcase-chrome-title">
          PaperPuff - Applications ({applications.length} tracked locally)
        </span>
        <div className="tracker-chrome-right">
          {dirty && (
            <button
              type="button"
              className="tracker-reset-btn"
              onClick={handleReset}
            >
              Reset demo
            </button>
          )}
          <span className="studio-wcag-pill">AES-256-GCM Encrypted</span>
        </div>
      </div>

      {/* Filter Pills + Search Bar */}
      <div className="tracker-toolbar">
        <div
          className="tracker-filter-pills"
          role="group"
          aria-label="Filter applications by status"
        >
          <button
            type="button"
            className={`tracker-filter-pill ${
              statusFilter === "all" ? "is-active" : ""
            }`}
            aria-pressed={statusFilter === "all"}
            onClick={() => setStatusFilter("all")}
          >
            All ({applications.length})
          </button>

          {DEMO_STATUS_OPTIONS.map((opt) => {
            const count = applications.filter(
              (a) => a.status === opt.value
            ).length;
            if (count === 0 && statusFilter !== opt.value) return null;
            return (
              <button
                key={opt.value}
                type="button"
                className={`tracker-filter-pill ${
                  statusFilter === opt.value ? "is-active" : ""
                }`}
                aria-pressed={statusFilter === opt.value}
                onClick={() => setStatusFilter(opt.value)}
              >
                <span
                  className="tracker-dot"
                  style={{ background: opt.dotColor }}
                  aria-hidden="true"
                />
                {opt.label} ({count})
              </button>
            );
          })}
        </div>

        <div className="tracker-search-wrap">
          <label htmlFor="demo-applications-search" className="sr-only">
            Search demo applications
          </label>
          <input
            id="demo-applications-search"
            type="search"
            className="tracker-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search role, company, or city..."
          />
        </div>
      </div>

      {/* Split Workspace: Applications List + Selected Application Snapshot */}
      <div className="tracker-split">
        <div className="tracker-list-pane">
          {filtered.length === 0 ? (
            <div className="tracker-empty">
              <strong>No matching applications</strong>
              <p>
                Try clearing your search or switching back to &ldquo;All&rdquo;
                statuses.
              </p>
              <button
                type="button"
                className="tracker-clear-btn"
                onClick={() => {
                  setStatusFilter("all");
                  setQuery("");
                }}
              >
                Show all applications
              </button>
            </div>
          ) : (
            <div className="tracker-rows" role="list" aria-label="Tracked roles">
              {filtered.map((app) => {
                const isSelected = app.id === selectedApp.id;
                const statusMeta = getStatusMeta(app.status);
                return (
                  <div
                    key={app.id}
                    role="listitem"
                    className={`tracker-row ${isSelected ? "is-selected" : ""}`}
                  >
                    <button
                      type="button"
                      className="tracker-row-main"
                      onClick={() => setSelectedId(app.id)}
                      aria-current={isSelected ? "true" : undefined}
                    >
                      <span className="tracker-row-title">{app.jobTitle}</span>
                      <span className="tracker-row-meta">
                        {app.company} · {app.location}
                      </span>
                      <span className="tracker-row-sub">
                        Applied {app.appliedDate} · {app.layoutName}
                      </span>
                    </button>

                    <div className="tracker-row-controls">
                      <label
                        htmlFor={`demo-status-${app.id}`}
                        className="sr-only"
                      >
                        Status for {app.jobTitle} at {app.company}
                      </label>
                      <div className="tracker-select-wrap">
                        <span
                          className="tracker-dot"
                          style={{ background: statusMeta.dotColor }}
                          aria-hidden="true"
                        />
                        <select
                          id={`demo-status-${app.id}`}
                          className="tracker-status-select"
                          value={app.status}
                          onChange={(e) =>
                            handleStatusChange(
                              app.id,
                              e.target.value as DemoApplicationStatus
                            )
                          }
                        >
                          {DEMO_STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <button
                        type="button"
                        className={`tracker-open-btn ${
                          isSelected ? "is-active" : ""
                        }`}
                        onClick={() => setSelectedId(app.id)}
                      >
                        {isSelected ? "Viewing" : "Inspect"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Inspector Panel mirroring ApplicationWorkspace tabs */}
        <aside
          className="tracker-inspector"
          aria-label="Selected application workspace preview"
        >
          <div className="tracker-inspector-head">
            <div className="tracker-inspector-title-row">
              <h3>{selectedApp.jobTitle}</h3>
              <span
                className="tracker-status-pill"
                style={{
                  background: selectedStatusMeta.badgeBg,
                  color: selectedStatusMeta.badgeText,
                }}
              >
                <span
                  className="tracker-dot"
                  style={{ background: selectedStatusMeta.dotColor }}
                  aria-hidden="true"
                />
                {selectedStatusMeta.label}
              </span>
            </div>
            <p className="tracker-inspector-meta">
              {selectedApp.company} · {selectedApp.location} · Applied{" "}
              {selectedApp.appliedDate}
            </p>
          </div>

          <div
            className="tracker-inspector-tabs"
            role="tablist"
            aria-label="Application record tabs"
          >
            <button
              type="button"
              role="tab"
              aria-selected={inspectorTab === "details"}
              className={`tracker-insp-tab ${
                inspectorTab === "details" ? "is-active" : ""
              }`}
              onClick={() => setInspectorTab("details")}
            >
              Job &amp; Notes
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={inspectorTab === "cv"}
              className={`tracker-insp-tab ${
                inspectorTab === "cv" ? "is-active" : ""
              }`}
              onClick={() => setInspectorTab("cv")}
            >
              CV Snapshot
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={inspectorTab === "factcheck"}
              className={`tracker-insp-tab ${
                inspectorTab === "factcheck" ? "is-active" : ""
              }`}
              onClick={() => setInspectorTab("factcheck")}
            >
              Fact Check ({selectedApp.missingRequirements.length}{" "}
              {selectedApp.missingRequirements.length === 1 ? "gap" : "gaps"})
            </button>
          </div>

          <div className="tracker-inspector-body">
            {inspectorTab === "details" && (
              <div className="tracker-insp-stack">
                <div className="tracker-insp-card">
                  <label
                    htmlFor="demo-notes-editor"
                    className="tracker-insp-label"
                  >
                    Notes &amp; interview log (editable)
                  </label>
                  <textarea
                    id="demo-notes-editor"
                    className="tracker-notes-textarea"
                    rows={4}
                    value={selectedApp.notes}
                    onChange={(e) =>
                      handleNotesChange(selectedApp.id, e.target.value)
                    }
                    placeholder="Recruiter name, referral details, follow-up dates, interview questions..."
                  />
                </div>

                <div className="tracker-insp-card">
                  <span className="tracker-insp-label">Saved vacancy link</span>
                  <code className="tracker-url-code">{selectedApp.jobUrl}</code>
                  <span
                    className="tracker-insp-label"
                    style={{ marginTop: 10 }}
                  >
                    Extracted requirements
                  </span>
                  <ul className="tracker-insp-list">
                    {selectedApp.requirements.map((req) => (
                      <li key={req}>{req}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {inspectorTab === "cv" && (
              <div className="tracker-insp-stack">
                <div className="tracker-snapshot-banner">
                  <span>
                    <strong>Frozen snapshot:</strong> {selectedApp.layoutName}{" "}
                    layout · tailored via {selectedApp.providerUsed}
                  </span>
                </div>

                <div className="tracker-insp-card">
                  <span className="tracker-insp-label">Tailored summary</span>
                  <p className="tracker-insp-prose">{selectedApp.cvSummary}</p>
                </div>

                <div className="tracker-insp-card">
                  <span className="tracker-insp-label">
                    Prioritized highlights included in PDF
                  </span>
                  <ul className="tracker-insp-list">
                    {selectedApp.cvHighlights.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>

                <p className="tracker-insp-footnote">
                  Editing or deleting this application never alters your master
                  Profile or the CV versions saved for other roles.
                </p>
              </div>
            )}

            {inspectorTab === "factcheck" && (
              <div className="tracker-insp-stack">
                <div className="tracker-verified-banner">
                  <strong>
                    ✓ {selectedApp.verifiedSourceCount} verified profile sources
                    linked
                  </strong>
                  <span>
                    Generated via {selectedApp.providerUsed} - zero invented
                    skills or employers.
                  </span>
                </div>

                <div className="tracker-insp-card">
                  <span className="tracker-insp-label">Matched strengths</span>
                  <ul className="tracker-insp-list">
                    {selectedApp.matchedStrengths.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="tracker-insp-card is-gap-card">
                  <span className="tracker-insp-label">
                    Vacancy gaps (never added to CV)
                  </span>
                  {selectedApp.missingRequirements.length === 0 ? (
                    <p className="tracker-insp-prose">
                      No obvious missing requirements flagged for this role.
                    </p>
                  ) : (
                    <ul className="tracker-insp-list">
                      {selectedApp.missingRequirements.map((gap) => (
                        <li key={gap}>{gap}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
