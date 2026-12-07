import { useEffect, useMemo, useState } from "react";
import {
  IconCheckCircle,
  IconFileText,
  IconSparkles,
} from "../../components/Icons";
import { Select } from "../../components/Select";
import type { JobSkillRequirement } from "../../types/domain";
import {
  highlightSkillInQuote,
  SKILL_CATEGORIES,
  SKILL_PROFICIENCY_NONE,
  SKILL_PROFICIENCY_OPTIONS,
  type ConfirmedSkillDraft,
  type MissingSkillCandidate,
} from "./skillCheckIn";

export type CheckInDecision = "pending" | "yes" | "no";

export interface CheckInItemState {
  candidate: MissingSkillCandidate;
  decision: CheckInDecision;
  category: string;
  proficiency: string;
}

interface SkillCheckInStepProps {
  company: string;
  matchedSkills: JobSkillRequirement[];
  items: CheckInItemState[];
  activeIndex: number;
  viewMode: "deck" | "summary";
  onActiveIndexChange: (index: number) => void;
  onViewModeChange: (mode: "deck" | "summary") => void;
  onUpdateItem: (id: string, patch: Partial<Omit<CheckInItemState, "candidate">>) => void;
  onDecide: (id: string, decision: "yes" | "no") => void;
}

export function buildConfirmedSkillDrafts(
  items: CheckInItemState[]
): ConfirmedSkillDraft[] {
  return items
    .filter((item) => item.decision === "yes")
    .map((item) => ({
      name: item.candidate.skill.name,
      category: item.category,
      proficiency:
        item.proficiency === SKILL_PROFICIENCY_NONE ? null : item.proficiency,
    }));
}

export function SkillCheckInStep({
  company,
  matchedSkills,
  items,
  activeIndex,
  viewMode,
  onActiveIndexChange,
  onViewModeChange,
  onUpdateItem,
  onDecide,
}: SkillCheckInStepProps) {
  const [matchedOpen, setMatchedOpen] = useState(false);

  const confirmedItems = useMemo(
    () => items.filter((item) => item.decision === "yes"),
    [items]
  );

  const totalCount = matchedSkills.length + items.length;
  const matchedCount = matchedSkills.length + confirmedItems.length;
  const basePct = totalCount > 0 ? Math.round((matchedSkills.length / totalCount) * 100) : 0;
  const currentPct = totalCount > 0 ? Math.round((matchedCount / totalCount) * 100) : 0;
  const baseWidthPct = totalCount > 0 ? (matchedSkills.length / totalCount) * 100 : 0;
  const addedWidthPct = totalCount > 0 ? (confirmedItems.length / totalCount) * 100 : 0;

  const safeIndex = Math.min(Math.max(activeIndex, 0), Math.max(items.length - 1, 0));
  const currentItem = items[safeIndex];

  const categoryOptions = useMemo(() => {
    const base = [...SKILL_CATEGORIES] as string[];
    if (currentItem && !base.includes(currentItem.category)) {
      base.unshift(currentItem.category);
    }
    return base.map((cat) => ({ value: cat, label: cat }));
  }, [currentItem]);

  useEffect(() => {
    if (viewMode !== "deck" || !currentItem) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target instanceof HTMLElement ? e.target : null;
      const tag = target?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target?.getAttribute("role") === "combobox" ||
        target?.getAttribute("role") === "option" ||
        target?.closest('[role="listbox"]')
      ) {
        return;
      }

      const key = e.key.toLowerCase();
      if (key === "y") {
        e.preventDefault();
        onDecide(currentItem.candidate.id, "yes");
      } else if (key === "n") {
        e.preventDefault();
        onDecide(currentItem.candidate.id, "no");
      } else if (e.key === "ArrowLeft" && safeIndex > 0) {
        e.preventDefault();
        onActiveIndexChange(safeIndex - 1);
      } else if (e.key === "ArrowRight" && safeIndex < items.length - 1) {
        e.preventDefault();
        onActiveIndexChange(safeIndex + 1);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [viewMode, currentItem, safeIndex, items.length, onDecide, onActiveIndexChange]);

  const companyLabel = company.trim() || "this job";

  return (
    <div className="section-stack" style={{ gap: 14 }}>
      {/* Live Profile Skill Coverage Bar */}
      <div className="skill-checkin-meter">
        <div className="row-between" style={{ flexWrap: "wrap", gap: 8 }}>
          <div className="row-inline" style={{ gap: 8 }}>
            <span className="skill-checkin-meter-title">Profile Skill Coverage</span>
            {confirmedItems.length > 0 && (
              <span className="skill-checkin-added-pill">
                +{confirmedItems.length} confirmed
              </span>
            )}
          </div>
          <div className="row-inline" style={{ gap: 8 }}>
            <span className="skill-checkin-meter-fraction">
              {matchedCount} / {totalCount} skills
            </span>
            <span className="skill-checkin-meter-pct">{currentPct}%</span>
          </div>
        </div>
        <div
          className="skill-checkin-bar"
          role="progressbar"
          aria-label="Profile skill coverage"
          aria-valuenow={currentPct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="skill-checkin-bar-base"
            style={{ width: `${baseWidthPct}%` }}
          />
          <div
            className="skill-checkin-bar-added"
            style={{ width: `${addedWidthPct}%` }}
          />
        </div>
      </div>

      {/* Interactive Queue Pills */}
      <div
        className="skill-checkin-queue"
        role="group"
        aria-label="Missing skills to review"
      >
        {items.map((item, idx) => {
          const isCurrent = viewMode === "deck" && idx === safeIndex;
          const statusClass =
            item.decision === "yes"
              ? "is-yes"
              : item.decision === "no"
                ? "is-no"
                : "is-pending";
          return (
            <button
              key={item.candidate.id}
              type="button"
              className={`skill-queue-pill ${statusClass} ${isCurrent ? "is-current" : ""}`}
              onClick={() => {
                onActiveIndexChange(idx);
                onViewModeChange("deck");
              }}
              aria-current={isCurrent ? "step" : undefined}
            >
              {item.decision === "yes" ? (
                <span className="skill-queue-icon" aria-hidden="true">✓</span>
              ) : item.decision === "no" ? (
                <span className="skill-queue-icon" aria-hidden="true">–</span>
              ) : (
                <span className="skill-queue-dot" aria-hidden="true" />
              )}
              <span>{item.candidate.skill.name}</span>
            </button>
          );
        })}
      </div>

      {/* Main Stage: Spotlight Card OR Summary */}
      {viewMode === "summary" ? (
        <div className="skill-checkin-summary">
          <div className="skill-checkin-summary-top">
            <div style={{ minWidth: 0 }}>
              <div className="skill-checkin-summary-kicker">
                <IconCheckCircle size={14} />
                <span>Check-in complete</span>
              </div>
              <h3 className="skill-checkin-summary-title">
                {confirmedItems.length > 0
                  ? `Great catch — ${confirmedItems.length} ${confirmedItems.length === 1 ? "skill" : "skills"} ready to save to your Profile`
                  : matchedSkills.length > 0
                    ? `All set — we'll highlight your ${matchedSkills.length} matched Profile ${matchedSkills.length === 1 ? "strength" : "strengths"}`
                    : "All set — continuing with your existing Profile"}
              </h3>
              <p className="skill-checkin-summary-sub">
                {confirmedItems.length > 0
                  ? `Your skill coverage rose from ${basePct}% to ${currentPct}%. Confirmed skills will be saved to your Profile so they're grounded in this CV and ready for future vacancies.`
                  : "Unmatched requirements will remain transparently flagged in Fact Check and never added to your CV."}
              </p>
            </div>
            {totalCount > 0 && (
              <div className="skill-checkin-lift-box">
                <span className="skill-checkin-lift-label">Match Lift</span>
                <span className="skill-checkin-lift-value">
                  {basePct}% <span className="skill-checkin-lift-arrow">→</span>{" "}
                  <strong>{currentPct}%</strong>
                </span>
              </div>
            )}
          </div>

          {confirmedItems.length > 0 && (
            <div className="skill-checkin-confirmed-wrap">
              <span className="skill-checkin-confirmed-label">
                Skills to add to your Profile:
              </span>
              <div className="chip-list">
                {confirmedItems.map((item) => (
                  <span key={item.candidate.id} className="skill-confirmed-chip">
                    <span className="skill-confirmed-check" aria-hidden="true">✓</span>
                    <strong>{item.candidate.skill.name}</strong>
                    <span className="text-muted">· {item.category}</span>
                    {item.proficiency !== SKILL_PROFICIENCY_NONE && (
                      <span className="skill-confirmed-prof">{item.proficiency}</span>
                    )}
                    <button
                      type="button"
                      className="chip-remove"
                      onClick={() => onDecide(item.candidate.id, "no")}
                      aria-label={`Remove ${item.candidate.skill.name} from confirmed skills`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        currentItem && (
          <div
            key={currentItem.candidate.id}
            className="skill-spotlight-card"
            aria-live="polite"
          >
            <div className="skill-spotlight-accent" aria-hidden="true" />
            <div className="skill-spotlight-body">
              <div className="row-between" style={{ flexWrap: "wrap", gap: 8 }}>
                <span className="skill-spotlight-counter">
                  Skill {safeIndex + 1} of {items.length} · Not in your Profile yet
                </span>
                <div className="row-inline" style={{ gap: 6, flexWrap: "wrap" }}>
                  {currentItem.candidate.mentionedInExperience && (
                    <span className="skill-priority-badge is-history">
                      <IconSparkles size={12} />
                      In your work history
                    </span>
                  )}
                  <span
                    className={`skill-priority-badge ${
                      currentItem.candidate.skill.priority === "core"
                        ? "is-core"
                        : "is-preferred"
                    }`}
                  >
                    {currentItem.candidate.skill.priority === "core" && (
                      <span className="skill-priority-dot" aria-hidden="true" />
                    )}
                    {currentItem.candidate.skill.priority === "core"
                      ? "Core requirement"
                      : "Nice to have"}
                  </span>
                </div>
              </div>

              <div className="skill-spotlight-prompt">
                <span className="skill-spotlight-eyebrow">
                  This vacancy asks for:
                </span>
                <div className="skill-spotlight-heading-row">
                  <h3 className="skill-spotlight-name">
                    {currentItem.candidate.skill.name}
                  </h3>
                  <span className="skill-spotlight-question">
                    — do you have this skill?
                  </span>
                </div>
              </div>

              {currentItem.candidate.skill.context && (
                <div className="skill-spotlight-quote">
                  <div className="skill-spotlight-quote-head">
                    <IconFileText size={13} />
                    <span>Mentioned in {companyLabel}&apos;s posting</span>
                  </div>
                  <p className="skill-spotlight-quote-text">
                    “
                    {highlightSkillInQuote(
                      currentItem.candidate.skill.context,
                      currentItem.candidate.skill.name
                    ).map((seg, i) =>
                      seg.highlight ? (
                        <mark key={i} className="skill-quote-mark">
                          {seg.text}
                        </mark>
                      ) : (
                        <span key={i}>{seg.text}</span>
                      )
                    )}
                    ”
                  </p>
                </div>
              )}

              <div className="skill-spotlight-fields">
                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="checkin-skill-category">Profile category</label>
                    <Select
                      id="checkin-skill-category"
                      size="sm"
                      value={currentItem.category}
                      onValueChange={(value) =>
                        onUpdateItem(currentItem.candidate.id, { category: value })
                      }
                      options={categoryOptions}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="checkin-skill-proficiency">
                      Proficiency <span className="text-muted">(optional)</span>
                    </label>
                    <Select
                      id="checkin-skill-proficiency"
                      size="sm"
                      value={currentItem.proficiency}
                      onValueChange={(value) =>
                        onUpdateItem(currentItem.candidate.id, { proficiency: value })
                      }
                      options={SKILL_PROFICIENCY_OPTIONS}
                    />
                  </div>
                </div>
                <span className="field-hint">
                  Confirmed skills are saved to your Profile so they&apos;re grounded in this CV and ready for future applications.
                </span>
              </div>

              <div className="skill-spotlight-actions">
                <button
                  type="button"
                  className="btn btn-primary skill-btn-yes"
                  onClick={() => onDecide(currentItem.candidate.id, "yes")}
                >
                  <span>Yes, add {currentItem.candidate.skill.name} to my Profile</span>
                  <kbd className="pp-kbd pp-kbd-on-primary" aria-hidden="true">Y</kbd>
                </button>
                <button
                  type="button"
                  className="btn skill-btn-no"
                  onClick={() => onDecide(currentItem.candidate.id, "no")}
                >
                  <span>Not really · Skip</span>
                  <kbd className="pp-kbd" aria-hidden="true">N</kbd>
                </button>
              </div>
            </div>
          </div>
        )
      )}

      {/* Collapsible Matched Profile Skills Drawer */}
      {matchedSkills.length > 0 && (
        <div className="skill-matched-drawer">
          <button
            type="button"
            className="skill-matched-toggle"
            onClick={() => setMatchedOpen((open) => !open)}
            aria-expanded={matchedOpen}
          >
            <span className="row-inline" style={{ gap: 8 }}>
              <span className="skill-matched-check-badge" aria-hidden="true">✓</span>
              <span>
                Already matched from your Profile (
                <strong>
                  {matchedSkills.length}{" "}
                  {matchedSkills.length === 1 ? "skill" : "skills"}
                </strong>
                )
              </span>
            </span>
            <span
              className={`skill-matched-chevron ${matchedOpen ? "is-open" : ""}`}
              aria-hidden="true"
            >
              ▾
            </span>
          </button>
          {matchedOpen && (
            <div className="skill-matched-body">
              <div className="chip-list">
                {matchedSkills.map((skill) => (
                  <span key={skill.name} className="skill-matched-chip">
                    <span aria-hidden="true">✓</span>
                    <span>{skill.name}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
