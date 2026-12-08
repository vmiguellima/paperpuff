import { useState } from "react";
import { EmptyState } from "../../components/EmptyState";
import { IconPlus, IconTrash } from "../../components/Icons";
import type { CustomSection, CustomSectionItem } from "../../types/domain";

interface CustomSectionsSectionProps {
  sections: CustomSection[];
  onChange: (sections: CustomSection[]) => void;
}

const SECTION_PRESETS = [
  "Open Source",
  "Projects",
  "Publications",
  "Certifications",
  "Volunteering",
  "Speaking",
  "Awards",
] as const;

function createCustomItem(): CustomSectionItem {
  return {
    id: crypto.randomUUID(),
    title: "",
    subtitle: "",
    location: "",
    url: "",
    startDate: "",
    endDate: "",
    current: false,
    summary: "",
    highlights: [""],
    technologies: [],
  };
}

function createCustomSection(title = ""): CustomSection {
  return {
    id: crypto.randomUUID(),
    title,
    items: [createCustomItem()],
  };
}

export function CustomSectionsSection({
  sections,
  onChange,
}: CustomSectionsSectionProps) {
  const [techDrafts, setTechDrafts] = useState<Record<string, string>>({});

  const addSection = (presetTitle = "") => {
    onChange([...sections, createCustomSection(presetTitle)]);
  };

  const updateSection = (sectionId: string, patch: Partial<CustomSection>) => {
    onChange(
      sections.map((section) =>
        section.id === sectionId ? { ...section, ...patch } : section
      )
    );
  };

  const removeSection = (sectionId: string) => {
    onChange(sections.filter((section) => section.id !== sectionId));
  };

  const moveSection = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= sections.length) return;
    const copy = [...sections];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    onChange(copy);
  };

  const addItem = (sectionId: string) => {
    onChange(
      sections.map((section) =>
        section.id === sectionId
          ? { ...section, items: [createCustomItem(), ...section.items] }
          : section
      )
    );
  };

  const updateItem = (
    sectionId: string,
    itemId: string,
    patch: Partial<CustomSectionItem>
  ) => {
    onChange(
      sections.map((section) =>
        section.id === sectionId
          ? {
              ...section,
              items: section.items.map((item) =>
                item.id === itemId ? { ...item, ...patch } : item
              ),
            }
          : section
      )
    );
  };

  const removeItem = (sectionId: string, itemId: string) => {
    onChange(
      sections.map((section) =>
        section.id === sectionId
          ? {
              ...section,
              items: section.items.filter((item) => item.id !== itemId),
            }
          : section
      )
    );
  };

  const moveItem = (sectionId: string, index: number, delta: -1 | 1) => {
    onChange(
      sections.map((section) => {
        if (section.id !== sectionId) return section;
        const target = index + delta;
        if (target < 0 || target >= section.items.length) return section;
        const copy = [...section.items];
        const [moved] = copy.splice(index, 1);
        copy.splice(target, 0, moved);
        return { ...section, items: copy };
      })
    );
  };

  const commitTech = (sectionId: string, item: CustomSectionItem) => {
    const val = (techDrafts[item.id] ?? "").trim();
    if (val && !item.technologies.includes(val)) {
      updateItem(sectionId, item.id, {
        technologies: [...item.technologies, val],
      });
    }
    setTechDrafts((prev) => ({ ...prev, [item.id]: "" }));
  };

  return (
    <div className="section-stack">
      <div className="row-between">
        <div>
          <h2>Custom Sections</h2>
          <p className="text-muted">
            Add open-source work, side projects, publications, certifications, or any custom CV section. AI will tailor and rephrase highlights from your saved facts for each vacancy.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => addSection("")}
        >
          <IconPlus size={14} />
          New section
        </button>
      </div>

      <div className="chip-list" aria-label="Quick section presets">
        {SECTION_PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            className="btn btn-sm"
            onClick={() => addSection(preset)}
          >
            + {preset}
          </button>
        ))}
      </div>

      {sections.length === 0 ? (
        <EmptyState
          title="No custom sections yet"
          description="Highlight open-source projects like Paperpuff, publications, certifications, talks, or volunteering so Paperpuff can weave them into tailored CVs."
          action={
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => addSection("Open Source")}
            >
              <IconPlus />
              Add Open Source section
            </button>
          }
        />
      ) : (
        <div className="section-stack">
          {sections.map((section, sIdx) => (
            <div key={section.id} className="entry-card">
              <div className="entry-card-header">
                <div className="field" style={{ flex: 1, marginBottom: 0 }}>
                  <label htmlFor={`custom-sec-title-${section.id}`}>Section heading</label>
                  <input
                    id={`custom-sec-title-${section.id}`}
                    className="input"
                    value={section.title}
                    onChange={(e) =>
                      updateSection(section.id, { title: e.target.value })
                    }
                    placeholder="e.g., Open Source, Projects, Publications, Certifications"
                  />
                </div>
                <div className="entry-actions" style={{ alignSelf: "flex-end" }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => addItem(section.id)}
                  >
                    <IconPlus size={14} />
                    Add entry
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => moveSection(sIdx, -1)}
                    disabled={sIdx === 0}
                    aria-label={`Move ${section.title || "section"} up`}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => moveSection(sIdx, 1)}
                    disabled={sIdx === sections.length - 1}
                    aria-label={`Move ${section.title || "section"} down`}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    onClick={() => removeSection(section.id)}
                    aria-label={`Remove ${section.title || "custom section"}`}
                  >
                    <IconTrash />
                  </button>
                </div>
              </div>

              {section.items.length === 0 ? (
                <div className="row-between" style={{ paddingTop: 4 }}>
                  <span className="text-muted">No entries in this section yet.</span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => addItem(section.id)}
                  >
                    <IconPlus size={14} />
                    Add first entry
                  </button>
                </div>
              ) : (
                <div className="item-list">
                  {section.items.map((item, iIdx) => (
                    <div
                      key={item.id}
                      className="entry-card"
                      style={{ background: "var(--bg-subtle, var(--surface-subtle))" }}
                    >
                      <div className="entry-card-header">
                        <div>
                          <h3>
                            {item.title.trim() || "Untitled entry"}
                            {item.subtitle.trim() ? ` · ${item.subtitle.trim()}` : ""}
                          </h3>
                          <span className="entry-meta">
                            {[
                              [item.startDate, item.current ? "Present" : item.endDate]
                                .filter(Boolean)
                                .join(" – "),
                              item.url.trim(),
                            ]
                              .filter(Boolean)
                              .join(" · ") || "Add details below"}
                          </span>
                        </div>
                        <div className="entry-actions">
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => moveItem(section.id, iIdx, -1)}
                            disabled={iIdx === 0}
                            aria-label={`Move ${item.title || "entry"} up`}
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => moveItem(section.id, iIdx, 1)}
                            disabled={iIdx === section.items.length - 1}
                            aria-label={`Move ${item.title || "entry"} down`}
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-icon"
                            onClick={() => removeItem(section.id, item.id)}
                            aria-label={`Remove ${item.title || "entry"}`}
                          >
                            <IconTrash />
                          </button>
                        </div>
                      </div>

                      <div className="form-grid-2">
                        <div className="field">
                          <label htmlFor={`custom-item-title-${item.id}`}>Title / Project name</label>
                          <input
                            id={`custom-item-title-${item.id}`}
                            className="input"
                            value={item.title}
                            onChange={(e) =>
                              updateItem(section.id, item.id, { title: e.target.value })
                            }
                            placeholder="e.g., Paperpuff"
                          />
                        </div>
                        <div className="field">
                          <label htmlFor={`custom-item-sub-${item.id}`}>
                            Role / Subtitle (optional)
                          </label>
                          <input
                            id={`custom-item-sub-${item.id}`}
                            className="input"
                            value={item.subtitle}
                            onChange={(e) =>
                              updateItem(section.id, item.id, { subtitle: e.target.value })
                            }
                            placeholder="e.g., Creator & Maintainer"
                          />
                        </div>
                      </div>

                      <div className="form-grid-3">
                        <div className="field">
                          <label htmlFor={`custom-item-url-${item.id}`}>Link / URL (optional)</label>
                          <input
                            id={`custom-item-url-${item.id}`}
                            className="input"
                            value={item.url}
                            onChange={(e) =>
                              updateItem(section.id, item.id, { url: e.target.value })
                            }
                            placeholder="e.g., github.com/user/repo"
                          />
                        </div>
                        <div className="field">
                          <label htmlFor={`custom-item-start-${item.id}`}>
                            Start date (optional)
                          </label>
                          <input
                            id={`custom-item-start-${item.id}`}
                            className="input"
                            value={item.startDate}
                            onChange={(e) =>
                              updateItem(section.id, item.id, { startDate: e.target.value })
                            }
                            placeholder="e.g., 2026-01"
                          />
                        </div>
                        <div className="field">
                          <label htmlFor={`custom-item-end-${item.id}`}>
                            End date (optional)
                          </label>
                          <input
                            id={`custom-item-end-${item.id}`}
                            className="input"
                            value={item.current ? "" : item.endDate ?? ""}
                            disabled={item.current}
                            onChange={(e) =>
                              updateItem(section.id, item.id, { endDate: e.target.value })
                            }
                            placeholder={item.current ? "Present" : "2026-12"}
                          />
                        </div>
                      </div>

                      <label className="checkbox-row">
                        <input
                          type="checkbox"
                          checked={item.current}
                          onChange={(e) =>
                            updateItem(section.id, item.id, {
                              current: e.target.checked,
                              endDate: e.target.checked ? null : item.endDate ?? "",
                            })
                          }
                        />
                        <span>Ongoing / active</span>
                      </label>

                      <div className="field">
                        <label htmlFor={`custom-item-summary-${item.id}`}>
                          Description / context for AI (optional)
                        </label>
                        <textarea
                          id={`custom-item-summary-${item.id}`}
                          className="textarea"
                          rows={2}
                          value={item.summary}
                          onChange={(e) =>
                            updateItem(section.id, item.id, { summary: e.target.value })
                          }
                          placeholder="Describe what you built, why it matters, and real outcomes so AI can rephrase it cleanly for each job."
                        />
                      </div>

                      <div className="field">
                        <div className="row-between">
                          <label>Key highlights & achievements</label>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() =>
                              updateItem(section.id, item.id, {
                                highlights: [...item.highlights, ""],
                              })
                            }
                          >
                            + Add bullet
                          </button>
                        </div>
                        <div className="item-list">
                          {item.highlights.map((bullet, bIdx) => (
                            <div key={bIdx} className="bullet-row">
                              <input
                                className="input"
                                aria-label={`${item.title || "Entry"} highlight ${bIdx + 1}`}
                                value={bullet}
                                onChange={(e) => {
                                  const next = [...item.highlights];
                                  next[bIdx] = e.target.value;
                                  updateItem(section.id, item.id, { highlights: next });
                                }}
                                placeholder="e.g., Built a local-first desktop app with Rust, Tauri, and encrypted SQLite."
                              />
                              <button
                                type="button"
                                className="btn btn-ghost btn-icon"
                                onClick={() =>
                                  updateItem(section.id, item.id, {
                                    highlights: item.highlights.filter((_, i) => i !== bIdx),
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
                        <label htmlFor={`custom-item-tech-${item.id}`}>
                          Tools & technologies used (optional)
                        </label>
                        <div className="row-inline">
                          <input
                            id={`custom-item-tech-${item.id}`}
                            className="input input-sm"
                            value={techDrafts[item.id] ?? ""}
                            onChange={(e) =>
                              setTechDrafts((prev) => ({
                                ...prev,
                                [item.id]: e.target.value,
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                commitTech(section.id, item);
                              }
                            }}
                            placeholder="Type a tool (e.g., Rust) and press Enter"
                          />
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => commitTech(section.id, item)}
                          >
                            Add
                          </button>
                        </div>
                        {item.technologies.length > 0 && (
                          <div className="chip-list" style={{ marginTop: 6 }}>
                            {item.technologies.map((tech) => (
                              <span key={tech} className="chip">
                                {tech}
                                <button
                                  type="button"
                                  className="chip-remove"
                                  onClick={() =>
                                    updateItem(section.id, item.id, {
                                      technologies: item.technologies.filter(
                                        (t) => t !== tech
                                      ),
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
          ))}
        </div>
      )}
    </div>
  );
}
