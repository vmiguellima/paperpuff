import { Select } from "../../components/Select";
import {
  APPLICATION_STATUS_OPTIONS,
  type ApplicationStatus,
  type JobPosting,
} from "../../types/domain";

interface JobDetailsPanelProps {
  job: JobPosting;
  status: ApplicationStatus;
  appliedDate: string;
  notes: string;
  saving: boolean;
  onChange: (patch: {
    job?: JobPosting;
    status?: ApplicationStatus;
    appliedDate?: string;
    notes?: string;
  }) => void;
  onSave: () => void;
}

export function JobDetailsPanel({
  job,
  status,
  appliedDate,
  notes,
  saving,
  onChange,
  onSave,
}: JobDetailsPanelProps) {
  return (
    <div className="section-stack">
      <div className="entry-card">
        <h3>Application Tracking</h3>
        <div className="form-grid-2">
          <div className="field">
            <label htmlFor="detail-status">Status</label>
            <Select
              id="detail-status"
              value={status}
              onValueChange={(value) =>
                onChange({ status: value as ApplicationStatus })
              }
              options={APPLICATION_STATUS_OPTIONS}
            />
          </div>
          <div className="field">
            <label htmlFor="detail-date">Application date</label>
            <input
              id="detail-date"
              className="input"
              type="date"
              value={appliedDate}
              onChange={(e) => onChange({ appliedDate: e.target.value })}
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="detail-notes">Notes & interview log</label>
          <textarea
            id="detail-notes"
            className="textarea"
            rows={4}
            value={notes}
            onChange={(e) => onChange({ notes: e.target.value })}
            placeholder="Recruiter name, referral details, follow-up dates, interview questions..."
          />
        </div>
      </div>

      <div className="entry-card">
        <h3>Vacancy Details</h3>
        <div className="form-grid-2">
          <div className="field">
            <label htmlFor="detail-title">Job title</label>
            <input
              id="detail-title"
              className="input"
              value={job.title}
              onChange={(e) => onChange({ job: { ...job, title: e.target.value } })}
            />
          </div>
          <div className="field">
            <label htmlFor="detail-company">Company</label>
            <input
              id="detail-company"
              className="input"
              value={job.company}
              onChange={(e) => onChange({ job: { ...job, company: e.target.value } })}
            />
          </div>
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label htmlFor="detail-location">Location</label>
            <input
              id="detail-location"
              className="input"
              value={job.location}
              onChange={(e) => onChange({ job: { ...job, location: e.target.value } })}
            />
          </div>
          <div className="field">
            <label htmlFor="detail-url">Vacancy URL</label>
            <input
              id="detail-url"
              className="input"
              value={job.url}
              onChange={(e) => onChange({ job: { ...job, url: e.target.value } })}
            />
          </div>
        </div>

        {job.requirements.length > 0 && (
          <div className="field">
            <label>Extracted requirements</label>
            <ul style={{ paddingLeft: 18, display: "flex", flexDirection: "column", gap: 4 }}>
              {job.requirements.map((req, idx) => (
                <li key={idx} className="entry-meta">
                  {req}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onSave}
            disabled={saving}
          >
            {saving ? "Saving…" : "Save application details"}
          </button>
        </div>
      </div>
    </div>
  );
}
