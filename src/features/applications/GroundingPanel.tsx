import { IconShield } from "../../components/Icons";
import type { GroundingReport } from "../../types/domain";

interface GroundingPanelProps {
  report: GroundingReport;
  providerUsed: string;
}

export function GroundingPanel({ report, providerUsed }: GroundingPanelProps) {
  return (
    <div className="section-stack">
      <div className="notice notice-success">
        <div className="row-inline">
          <IconShield size={16} />
          <strong>Factual grounding verified</strong>
        </div>
        <span>
          {report.verifiedSourceCount} verified profile items linked directly from your saved Profile. Generated via {providerUsed}.
        </span>
      </div>

      <div className="entry-card">
        <h3>Matched strengths</h3>
        {report.matchedStrengths.length === 0 ? (
          <p className="text-muted">No specific highlights recorded for this run.</p>
        ) : (
          <ul style={{ paddingLeft: 18, display: "flex", flexDirection: "column", gap: 6 }}>
            {report.matchedStrengths.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        )}
      </div>

      <div className="entry-card">
        <div>
          <h3>Vacancy gaps (never added to CV)</h3>
          <p className="text-muted">
            Requirements found in the job posting that do not appear in your saved profile. Use these to prepare for interviews or update your profile if you actually have them.
          </p>
        </div>
        {report.missingRequirements.length === 0 ? (
          <p className="text-muted">No obvious missing requirements flagged.</p>
        ) : (
          <ul style={{ paddingLeft: 18, display: "flex", flexDirection: "column", gap: 6 }}>
            {report.missingRequirements.map((gap, idx) => (
              <li key={idx}>{gap}</li>
            ))}
          </ul>
        )}
      </div>

      <div className="entry-card">
        <h3>Integrity audit log</h3>
        <ul style={{ paddingLeft: 18, display: "flex", flexDirection: "column", gap: 6 }}>
          {report.integrityNotes.map((note, idx) => (
            <li key={idx} className="entry-meta">
              {note}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
