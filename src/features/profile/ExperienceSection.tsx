import { useState } from "react";
import { EmptyState } from "../../components/EmptyState";
import { IconPlus, IconTrash } from "../../components/Icons";
import type { ExperienceItem } from "../../types/domain";

interface ExperienceSectionProps {
  items: ExperienceItem[];
  onChange: (items: ExperienceItem[]) => void;
}

function createExperience(): ExperienceItem {
  return {
    id: crypto.randomUUID(),
    role: "",
    company: "",
    location: "",
    startDate: "",
    endDate: "",
    current: false,
    summary: "",
    highlights: [""],
    technologies: [],
  };
}

export function ExperienceSection({ items, onChange }: ExperienceSectionProps) {
  const [techDrafts, setTechDrafts] = useState<Record<string, string>>({});

  const addEntry = () => {
    onChange([createExperience(), ...items]);
  };

  const updateEntry = (id: string, patch: Partial<ExperienceItem>) => {
    onChange(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const removeEntry = (id: string) => {
    onChange(items.filter((item) => item.id !== id));
  };

  const moveEntry = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    onChange(copy);
  };

  return (
    <div className="section-stack">
      <div className="row-between">
        <div>
          <h2>Work Experience</h2>
          <p className="text-muted">
            Record your real roles, dates, and measurable accomplishments. Paperpuff only draws from saved entries.
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={addEntry}>
          <IconPlus size={14} />
          Add experience
        </button>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="No experience added yet"
          description="Add your previous and current roles with key highlights so Paperpuff can tailor relevant experience to each vacancy."
          action={
            <button type="button" className="btn btn-primary" onClick={addEntry}>
              <IconPlus />
              Add your first role
            </button>
          }
        />
      ) : (
        <div className="item-list">
          {items.map((exp, idx) => (
            <div key={exp.id} className="entry-card">
              <div className="entry-card-header">
                <div>
                  <h3>
                    {exp.role.trim() || "Untitled role"}
                    {exp.company.trim() ? ` · ${exp.company.trim()}` : ""}
                  </h3>
                  <span className="entry-meta">
                    {[exp.startDate, exp.current ? "Present" : exp.endDate]
                      .filter(Boolean)
                      .join(" – ") || "Add dates"}
                  </span>
                </div>
                <div className="entry-actions">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => moveEntry(idx, -1)}
                    disabled={idx === 0}
                    aria-label="Move experience up"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => moveEntry(idx, 1)}
                    disabled={idx === items.length - 1}
                    aria-label="Move experience down"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    onClick={() => removeEntry(exp.id)}
                    aria-label={`Remove ${exp.role || "experience"}`}
                  >
                    <IconTrash />
                  </button>
                </div>
              </div>

              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor={`exp-role-${exp.id}`}>Job title</label>
                  <input
                    id={`exp-role-${exp.id}`}
                    className="input"
                    value={exp.role}
                    onChange={(e) => updateEntry(exp.id, { role: e.target.value })}
                    placeholder="e.g., Product Engineer"
                  />
                </div>
                <div className="field">
                  <label htmlFor={`exp-company-${exp.id}`}>Company</label>
                  <input
                    id={`exp-company-${exp.id}`}
                    className="input"
                    value={exp.company}
                    onChange={(e) => updateEntry(exp.id, { company: e.target.value })}
                    placeholder="e.g., Acme Corp"
                  />
                </div>
              </div>

              <div className="form-grid-3">
                <div className="field">
                  <label htmlFor={`exp-location-${exp.id}`}>Location</label>
                  <input
                    id={`exp-location-${exp.id}`}
                    className="input"
                    value={exp.location}
                    onChange={(e) => updateEntry(exp.id, { location: e.target.value })}
                    placeholder="Berlin / Remote"
                  />
                </div>
                <div className="field">
                  <label htmlFor={`exp-start-${exp.id}`}>Start date</label>
                  <input
                    id={`exp-start-${exp.id}`}
                    className="input"
                    value={exp.startDate}
                    onChange={(e) => updateEntry(exp.id, { startDate: e.target.value })}
                    placeholder="2022-03 or Mar 2022"
                  />
                </div>
                <div className="field">
                  <label htmlFor={`exp-end-${exp.id}`}>End date</label>
                  <input
                    id={`exp-end-${exp.id}`}
                    className="input"
                    value={exp.current ? "" : exp.endDate ?? ""}
                    disabled={exp.current}
                    onChange={(e) => updateEntry(exp.id, { endDate: e.target.value })}
                    placeholder={exp.current ? "Present" : "2025-01"}
                  />
                </div>
              </div>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={exp.current}
                  onChange={(e) =>
                    updateEntry(exp.id, {
                      current: e.target.checked,
                      endDate: e.target.checked ? null : exp.endDate ?? "",
                    })
                  }
                />
                <span>I currently work in this role</span>
              </label>

              <div className="field">
                <label htmlFor={`exp-summary-${exp.id}`}>Role context (optional)</label>
                <textarea
                  id={`exp-summary-${exp.id}`}
                  className="textarea"
                  rows={2}
                  value={exp.summary}
                  onChange={(e) => updateEntry(exp.id, { summary: e.target.value })}
                  placeholder="Brief context about the team, scope, or product..."
                />
              </div>

              <div className="field">
                <div className="row-between">
                  <label>Key highlights & achievements</label>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() =>
                      updateEntry(exp.id, { highlights: [...exp.highlights, ""] })
                    }
                  >
                    + Add bullet
                  </button>
                </div>
                <div className="item-list">
                  {exp.highlights.map((bullet, bIdx) => (
                    <div key={bIdx} className="bullet-row">
                      <input
                        className="input"
                        aria-label={`Highlight ${bIdx + 1}`}
                        value={bullet}
                        onChange={(e) => {
                          const next = [...exp.highlights];
                          next[bIdx] = e.target.value;
                          updateEntry(exp.id, { highlights: next });
                        }}
                        placeholder="e.g., Reduced checkout latency by 32% by optimizing SQL queries."
                      />
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        onClick={() =>
                          updateEntry(exp.id, {
                            highlights: exp.highlights.filter((_, i) => i !== bIdx),
                          })
                        }
                        aria-label={`Remove highlight ${bIdx + 1}`}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="field">
                <label htmlFor={`exp-tech-${exp.id}`}>Tools & technologies used</label>
                <div className="row-inline">
                  <input
                    id={`exp-tech-${exp.id}`}
                    className="input input-sm"
                    value={techDrafts[exp.id] ?? ""}
                    onChange={(e) =>
                      setTechDrafts((prev) => ({ ...prev, [exp.id]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        const val = (techDrafts[exp.id] ?? "").trim();
                        if (val && !exp.technologies.includes(val)) {
                          updateEntry(exp.id, {
                            technologies: [...exp.technologies, val],
                          });
                        }
                        setTechDrafts((prev) => ({ ...prev, [exp.id]: "" }));
                      }
                    }}
                    placeholder="Type a tool (e.g., TypeScript) and press Enter"
                  />
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      const val = (techDrafts[exp.id] ?? "").trim();
                      if (val && !exp.technologies.includes(val)) {
                        updateEntry(exp.id, {
                          technologies: [...exp.technologies, val],
                        });
                      }
                      setTechDrafts((prev) => ({ ...prev, [exp.id]: "" }));
                    }}
                  >
                    Add
                  </button>
                </div>
                {exp.technologies.length > 0 && (
                  <div className="chip-list" style={{ marginTop: 6 }}>
                    {exp.technologies.map((tech) => (
                      <span key={tech} className="chip">
                        {tech}
                        <button
                          type="button"
                          className="chip-remove"
                          onClick={() =>
                            updateEntry(exp.id, {
                              technologies: exp.technologies.filter((t) => t !== tech),
                            })
                          }
                          aria-label={`Remove ${tech}`}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
