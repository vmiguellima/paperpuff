import { useEffect, useRef, useState } from "react";
import { IconChevronDown, IconEdit, IconGlobe } from "../../components/Icons";
import { Select } from "../../components/Select";
import type {
  CvDocument,
  CvLabels,
  TailoredCustomSection,
  TailoredCustomSectionItem,
  TailoredEducation,
  TailoredExperience,
} from "../../types/domain";
import {
  applyLanguagePresetToDocument,
  CV_LABEL_FIELD_META,
  CV_LANGUAGE_PRESETS,
  DEFAULT_CV_LABELS,
  findLanguagePreset,
  getDisplayLanguageName,
  hasCustomLabels,
  resolveCvLabels,
} from "./cvLanguages";

interface CvEditorPanelProps {
  cv: CvDocument;
  onChange: (next: CvDocument) => void;
  mode?: "tailored" | "general";
  /** Incrementing counter to programmatically expand & focus the Section Headers & Labels panel. */
  labelsPanelRequest?: number;
}

export function CvEditorPanel({
  cv,
  onChange,
  mode = "tailored",
  labelsPanelRequest = 0,
}: CvEditorPanelProps) {
  const customSections = cv.customSections ?? [];
  const isGeneral = mode === "general";
  const resolvedLabels = resolveCvLabels(cv.labels);
  const activeLanguageName = getDisplayLanguageName(cv.language);
  const labelsCustomized = hasCustomLabels(cv.labels, cv.language);

  const [labelsOpen, setLabelsOpen] = useState(false);
  const [editingContact, setEditingContact] = useState(false);
  const [editingExpIds, setEditingExpIds] = useState<Record<string, boolean>>({});
  const [editingEduIds, setEditingEduIds] = useState<Record<string, boolean>>({});
  const [editingCustomSectionIds, setEditingCustomSectionIds] = useState<Record<string, boolean>>(
    {}
  );
  const [editingCustomItemKeys, setEditingCustomItemKeys] = useState<Record<string, boolean>>({});
  const [editingSkills, setEditingSkills] = useState(false);
  const [editingLanguages, setEditingLanguages] = useState(false);

  const labelsCardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (labelsPanelRequest > 0) {
      setLabelsOpen(true);
      window.requestAnimationFrame(() => {
        labelsCardRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
    }
  }, [labelsPanelRequest]);

  const toggleRecord = (
    setter: React.Dispatch<React.SetStateAction<Record<string, boolean>>>,
    key: string
  ) => {
    setter((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const updateLabel = (key: keyof CvLabels, value: string) => {
    onChange({
      ...cv,
      labels: {
        ...resolvedLabels,
        [key]: value,
      },
    });
  };

  const resetLabelsToPreset = () => {
    const preset = findLanguagePreset(cv.language);
    onChange({
      ...cv,
      labels: preset ? { ...preset.labels } : { ...DEFAULT_CV_LABELS },
    });
  };

  const updateExp = (sourceId: string, patch: Partial<TailoredExperience>) => {
    onChange({
      ...cv,
      experiences: cv.experiences.map((e) =>
        e.sourceId === sourceId ? { ...e, ...patch } : e
      ),
    });
  };

  const moveExp = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= cv.experiences.length) return;
    const copy = [...cv.experiences];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    onChange({ ...cv, experiences: copy });
  };

  const updateCustomSection = (
    sectionId: string,
    patch: Partial<TailoredCustomSection>
  ) => {
    onChange({
      ...cv,
      customSections: customSections.map((s) =>
        s.sourceId === sectionId ? { ...s, ...patch } : s
      ),
    });
  };

  const moveCustomSection = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= customSections.length) return;
    const copy = [...customSections];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    onChange({ ...cv, customSections: copy });
  };

  const updateCustomItem = (
    sectionId: string,
    itemId: string,
    patch: Partial<TailoredCustomSectionItem>
  ) => {
    onChange({
      ...cv,
      customSections: customSections.map((s) =>
        s.sourceId === sectionId
          ? {
              ...s,
              items: s.items.map((item) =>
                item.sourceId === itemId ? { ...item, ...patch } : item
              ),
            }
          : s
      ),
    });
  };

  const moveCustomItem = (sectionId: string, index: number, delta: -1 | 1) => {
    onChange({
      ...cv,
      customSections: customSections.map((s) => {
        if (s.sourceId !== sectionId) return s;
        const target = index + delta;
        if (target < 0 || target >= s.items.length) return s;
        const copy = [...s.items];
        const [moved] = copy.splice(index, 1);
        copy.splice(target, 0, moved);
        return { ...s, items: copy };
      }),
    });
  };

  const updateEdu = (sourceId: string, patch: Partial<TailoredEducation>) => {
    onChange({
      ...cv,
      education: cv.education.map((e) =>
        e.sourceId === sourceId ? { ...e, ...patch } : e
      ),
    });
  };

  const renameSkillCategory = (oldCategory: string, nextCategory: string) => {
    onChange({
      ...cv,
      skills: cv.skills.map((s) => {
        const current = s.category.trim() || resolvedLabels.coreSkills;
        return current === oldCategory ? { ...s, category: nextCategory } : s;
      }),
    });
  };

  const skillCategories = Array.from(
    new Set(cv.skills.map((s) => s.category.trim() || resolvedLabels.coreSkills))
  );

  const presetOptions = CV_LANGUAGE_PRESETS.map((preset) => ({
    value: preset.code,
    label:
      preset.nativeName === preset.englishName
        ? preset.nativeName
        : `${preset.nativeName} (${preset.englishName})`,
  }));
  const matchedPreset = findLanguagePreset(cv.language);

  return (
    <div className="section-stack">
      <div ref={labelsCardRef} className="cv-labels-disclosure">
        <button
          type="button"
          id="toggle-cv-labels-btn"
          className="cv-labels-disclosure-trigger"
          aria-expanded={labelsOpen}
          onClick={() => setLabelsOpen((prev) => !prev)}
        >
          <span className="cv-labels-disclosure-lead">
            <IconGlobe size={14} />
            <span>Section headers &amp; labels</span>
            <span className="cv-labels-disclosure-meta">
              {activeLanguageName}
              {labelsCustomized ? " · Custom" : ""}
            </span>
          </span>
          <span
            className={`cv-labels-disclosure-chevron ${labelsOpen ? "open" : ""}`}
            aria-hidden="true"
          >
            <IconChevronDown size={13} />
          </span>
        </button>

        {labelsOpen && (
          <div className="cv-labels-disclosure-body">
            <div className="cv-labels-preset-row">
              <div className="field" style={{ flex: 1 }}>
                <label htmlFor="cv-labels-preset-select">Quick-fill language headers</label>
                <Select
                  id="cv-labels-preset-select"
                  size="sm"
                  value={matchedPreset?.code ?? ""}
                  placeholder={activeLanguageName}
                  onValueChange={(code) => {
                    onChange(applyLanguagePresetToDocument(cv, code));
                  }}
                  options={presetOptions}
                />
              </div>
              {labelsCustomized && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={resetLabelsToPreset}
                  style={{ alignSelf: "flex-end" }}
                >
                  Reset
                </button>
              )}
            </div>

            <div className="cv-labels-grid">
              {CV_LABEL_FIELD_META.map((field) => (
                <div key={field.key} className="field">
                  <label htmlFor={`cv-label-${field.key}`}>{field.label}</label>
                  <input
                    id={`cv-label-${field.key}`}
                    className="input input-sm"
                    value={cv.labels?.[field.key] ?? resolvedLabels[field.key]}
                    placeholder={field.placeholder}
                    onChange={(e) => updateLabel(field.key, e.target.value)}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="entry-card">
        <div className="entry-card-header">
          <h3>Header &amp; Summary</h3>
          <button
            type="button"
            className={`btn btn-ghost btn-sm ${editingContact ? "cv-edit-toggle-active" : ""}`}
            aria-expanded={editingContact}
            onClick={() => setEditingContact((prev) => !prev)}
            title="Edit contact details for this CV without changing your master Profile"
          >
            <IconEdit size={13} />
            {editingContact ? "Done" : "Contact"}
          </button>
        </div>

        {editingContact && (
          <div className="cv-inline-details-grid">
            <div className="field">
              <label htmlFor="cv-contact-name">Full name</label>
              <input
                id="cv-contact-name"
                className="input input-sm"
                value={cv.contact.fullName}
                onChange={(e) =>
                  onChange({
                    ...cv,
                    contact: { ...cv.contact, fullName: e.target.value },
                  })
                }
              />
            </div>
            <div className="field">
              <label htmlFor="cv-contact-location">Location</label>
              <input
                id="cv-contact-location"
                className="input input-sm"
                value={cv.contact.location}
                placeholder="e.g., Lisboa, Portugal"
                onChange={(e) =>
                  onChange({
                    ...cv,
                    contact: { ...cv.contact, location: e.target.value },
                  })
                }
              />
            </div>
          </div>
        )}

        <div className="field">
          <label htmlFor="cv-target-role">
            {isGeneral ? "Professional headline" : "Target role headline"}
          </label>
          <input
            id="cv-target-role"
            className="input"
            value={cv.targetRole}
            onChange={(e) => onChange({ ...cv, targetRole: e.target.value })}
            placeholder={
              isGeneral
                ? "e.g., Senior Software Engineer"
                : "e.g., Senior Frontend Engineer"
            }
          />
        </div>
        <div className="field">
          <label htmlFor="cv-summary">
            {isGeneral ? "Professional summary" : "Tailored professional summary"}
          </label>
          <textarea
            id="cv-summary"
            className="textarea"
            rows={4}
            value={cv.summary}
            onChange={(e) => onChange({ ...cv, summary: e.target.value })}
          />
        </div>
      </div>

      {cv.experiences.length > 0 && (
        <div className="section-stack">
          <div>
            <h3>{resolvedLabels.experience}</h3>
            <p className="text-muted">
              {isGeneral
                ? "Toggle entries on/off, reorder them, or refine wording for this CV."
                : "Toggle entries on/off, reorder relevance, or refine wording of highlights."}
            </p>
          </div>
          <div className="item-list">
            {cv.experiences.map((exp, idx) => {
              const isEditingDetails = Boolean(editingExpIds[exp.sourceId]);
              return (
                <div key={exp.sourceId} className="entry-card">
                  <div className="entry-card-header">
                    <label className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={exp.included}
                        onChange={(e) =>
                          updateExp(exp.sourceId, { included: e.target.checked })
                        }
                      />
                      <span>
                        <strong>{exp.role}</strong> · {exp.company}
                      </span>
                    </label>
                    <div className="entry-actions">
                      <button
                        type="button"
                        className={`btn btn-ghost btn-sm ${isEditingDetails ? "cv-edit-toggle-active" : ""}`}
                        aria-expanded={isEditingDetails}
                        aria-label={`Edit ${exp.role} details`}
                        title="Edit role, company, location, or dates for this CV"
                        onClick={() => toggleRecord(setEditingExpIds, exp.sourceId)}
                      >
                        <IconEdit size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={idx === 0}
                        onClick={() => moveExp(idx, -1)}
                        aria-label={`Move ${exp.role} up`}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={idx === cv.experiences.length - 1}
                        onClick={() => moveExp(idx, 1)}
                        aria-label={`Move ${exp.role} down`}
                      >
                        ↓
                      </button>
                    </div>
                  </div>

                  {isEditingDetails && (
                    <div className="cv-inline-details-grid">
                      <div className="field">
                        <label htmlFor={`cv-exp-role-${exp.sourceId}`}>Role title</label>
                        <input
                          id={`cv-exp-role-${exp.sourceId}`}
                          className="input input-sm"
                          value={exp.role}
                          onChange={(e) => updateExp(exp.sourceId, { role: e.target.value })}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor={`cv-exp-company-${exp.sourceId}`}>Company</label>
                        <input
                          id={`cv-exp-company-${exp.sourceId}`}
                          className="input input-sm"
                          value={exp.company}
                          onChange={(e) => updateExp(exp.sourceId, { company: e.target.value })}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor={`cv-exp-location-${exp.sourceId}`}>Location</label>
                        <input
                          id={`cv-exp-location-${exp.sourceId}`}
                          className="input input-sm"
                          value={exp.location}
                          onChange={(e) => updateExp(exp.sourceId, { location: e.target.value })}
                        />
                      </div>
                      <div className="cv-inline-dates-row">
                        <div className="field">
                          <label htmlFor={`cv-exp-start-${exp.sourceId}`}>Start</label>
                          <input
                            id={`cv-exp-start-${exp.sourceId}`}
                            className="input input-sm"
                            value={exp.startDate}
                            onChange={(e) =>
                              updateExp(exp.sourceId, { startDate: e.target.value })
                            }
                          />
                        </div>
                        <div className="field">
                          <label htmlFor={`cv-exp-end-${exp.sourceId}`}>End</label>
                          <input
                            id={`cv-exp-end-${exp.sourceId}`}
                            className="input input-sm"
                            disabled={exp.current}
                            placeholder={exp.current ? resolvedLabels.present : "YYYY-MM"}
                            value={exp.current ? "" : (exp.endDate ?? "")}
                            onChange={(e) =>
                              updateExp(exp.sourceId, {
                                endDate: e.target.value || null,
                              })
                            }
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {exp.included && (
                    <div className="field">
                      <div className="row-between">
                        <label>Highlights</label>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() =>
                            updateExp(exp.sourceId, {
                              highlights: [...exp.highlights, ""],
                            })
                          }
                        >
                          + Bullet
                        </button>
                      </div>
                      <div className="item-list">
                        {exp.highlights.map((bullet, bIdx) => (
                          <div key={bIdx} className="bullet-row">
                            <textarea
                              className="textarea"
                              rows={2}
                              style={{ minHeight: 54 }}
                              aria-label={`${exp.role} bullet ${bIdx + 1}`}
                              value={bullet}
                              onChange={(e) => {
                                const next = [...exp.highlights];
                                next[bIdx] = e.target.value;
                                updateExp(exp.sourceId, { highlights: next });
                              }}
                            />
                            <button
                              type="button"
                              className="btn btn-ghost btn-icon"
                              onClick={() =>
                                updateExp(exp.sourceId, {
                                  highlights: exp.highlights.filter((_, i) => i !== bIdx),
                                })
                              }
                              aria-label={`Remove bullet ${bIdx + 1}`}
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {customSections.length > 0 && (
        <div className="section-stack">
          <div>
            <h3>Custom Sections</h3>
            <p className="text-muted">
              {isGeneral
                ? "Toggle sections or entries on/off, rename headers, reorder, or refine highlights."
                : "Toggle sections or entries on/off, reorder them, or fine-tune tailored highlights."}
            </p>
          </div>
          <div className="item-list">
            {customSections.map((section, sIdx) => {
              const isEditingSection = Boolean(editingCustomSectionIds[section.sourceId]);
              return (
                <div key={section.sourceId} className="entry-card">
                  <div className="entry-card-header">
                    <label className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={section.included}
                        onChange={(e) =>
                          updateCustomSection(section.sourceId, {
                            included: e.target.checked,
                          })
                        }
                      />
                      <strong>{section.title}</strong>
                    </label>
                    <div className="entry-actions">
                      <button
                        type="button"
                        className={`btn btn-ghost btn-sm ${isEditingSection ? "cv-edit-toggle-active" : ""}`}
                        aria-expanded={isEditingSection}
                        aria-label={`Rename ${section.title} section`}
                        title="Rename this section header"
                        onClick={() =>
                          toggleRecord(setEditingCustomSectionIds, section.sourceId)
                        }
                      >
                        <IconEdit size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={sIdx === 0}
                        onClick={() => moveCustomSection(sIdx, -1)}
                        aria-label={`Move ${section.title} section up`}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={sIdx === customSections.length - 1}
                        onClick={() => moveCustomSection(sIdx, 1)}
                        aria-label={`Move ${section.title} section down`}
                      >
                        ↓
                      </button>
                    </div>
                  </div>

                  {isEditingSection && (
                    <div className="field">
                      <label htmlFor={`cv-custom-title-${section.sourceId}`}>
                        Section heading
                      </label>
                      <input
                        id={`cv-custom-title-${section.sourceId}`}
                        className="input input-sm"
                        value={section.title}
                        onChange={(e) =>
                          updateCustomSection(section.sourceId, { title: e.target.value })
                        }
                      />
                    </div>
                  )}

                  {section.included && section.items.length > 0 && (
                    <div className="item-list">
                      {section.items.map((item, iIdx) => {
                        const itemKey = `${section.sourceId}:${item.sourceId}`;
                        const isEditingItem = Boolean(editingCustomItemKeys[itemKey]);
                        return (
                          <div
                            key={item.sourceId}
                            className="entry-card"
                            style={{ background: "var(--bg-subtle, var(--surface-subtle))" }}
                          >
                            <div className="entry-card-header">
                              <label className="checkbox-row">
                                <input
                                  type="checkbox"
                                  checked={item.included}
                                  onChange={(e) =>
                                    updateCustomItem(section.sourceId, item.sourceId, {
                                      included: e.target.checked,
                                    })
                                  }
                                />
                                <span>
                                  <strong>{item.title}</strong>
                                  {item.subtitle ? ` · ${item.subtitle}` : ""}
                                </span>
                              </label>
                              <div className="entry-actions">
                                <button
                                  type="button"
                                  className={`btn btn-ghost btn-sm ${isEditingItem ? "cv-edit-toggle-active" : ""}`}
                                  aria-expanded={isEditingItem}
                                  aria-label={`Edit ${item.title} details`}
                                  title="Edit title, subtitle, or location"
                                  onClick={() =>
                                    toggleRecord(setEditingCustomItemKeys, itemKey)
                                  }
                                >
                                  <IconEdit size={13} />
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-sm"
                                  disabled={iIdx === 0}
                                  onClick={() => moveCustomItem(section.sourceId, iIdx, -1)}
                                  aria-label={`Move ${item.title} up`}
                                >
                                  ↑
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-sm"
                                  disabled={iIdx === section.items.length - 1}
                                  onClick={() => moveCustomItem(section.sourceId, iIdx, 1)}
                                  aria-label={`Move ${item.title} down`}
                                >
                                  ↓
                                </button>
                              </div>
                            </div>

                            {isEditingItem && (
                              <div className="cv-inline-details-grid">
                                <div className="field">
                                  <label htmlFor={`cv-ci-title-${item.sourceId}`}>Title</label>
                                  <input
                                    id={`cv-ci-title-${item.sourceId}`}
                                    className="input input-sm"
                                    value={item.title}
                                    onChange={(e) =>
                                      updateCustomItem(section.sourceId, item.sourceId, {
                                        title: e.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="field">
                                  <label htmlFor={`cv-ci-sub-${item.sourceId}`}>Subtitle</label>
                                  <input
                                    id={`cv-ci-sub-${item.sourceId}`}
                                    className="input input-sm"
                                    value={item.subtitle}
                                    onChange={(e) =>
                                      updateCustomItem(section.sourceId, item.sourceId, {
                                        subtitle: e.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="field">
                                  <label htmlFor={`cv-ci-loc-${item.sourceId}`}>Location</label>
                                  <input
                                    id={`cv-ci-loc-${item.sourceId}`}
                                    className="input input-sm"
                                    value={item.location}
                                    onChange={(e) =>
                                      updateCustomItem(section.sourceId, item.sourceId, {
                                        location: e.target.value,
                                      })
                                    }
                                  />
                                </div>
                              </div>
                            )}

                            {item.included && (
                              <div className="field">
                                <div className="row-between">
                                  <label>Highlights</label>
                                  <button
                                    type="button"
                                    className="btn btn-ghost btn-sm"
                                    onClick={() =>
                                      updateCustomItem(section.sourceId, item.sourceId, {
                                        highlights: [...item.highlights, ""],
                                      })
                                    }
                                  >
                                    + Bullet
                                  </button>
                                </div>
                                <div className="item-list">
                                  {item.highlights.map((bullet, bIdx) => (
                                    <div key={bIdx} className="bullet-row">
                                      <textarea
                                        className="textarea"
                                        rows={2}
                                        style={{ minHeight: 54 }}
                                        aria-label={`${item.title} bullet ${bIdx + 1}`}
                                        value={bullet}
                                        onChange={(e) => {
                                          const next = [...item.highlights];
                                          next[bIdx] = e.target.value;
                                          updateCustomItem(section.sourceId, item.sourceId, {
                                            highlights: next,
                                          });
                                        }}
                                      />
                                      <button
                                        type="button"
                                        className="btn btn-ghost btn-icon"
                                        onClick={() =>
                                          updateCustomItem(section.sourceId, item.sourceId, {
                                            highlights: item.highlights.filter(
                                              (_, i) => i !== bIdx
                                            ),
                                          })
                                        }
                                        aria-label={`Remove ${item.title} bullet ${bIdx + 1}`}
                                      >
                                        ×
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {cv.education.length > 0 && (
        <div className="section-stack">
          <h3>{resolvedLabels.education}</h3>
          <div className="item-list">
            {cv.education.map((edu) => {
              const isEditingEdu = Boolean(editingEduIds[edu.sourceId]);
              return (
                <div key={edu.sourceId} className="entry-card">
                  <div className="entry-card-header">
                    <label className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={edu.included}
                        onChange={(e) =>
                          updateEdu(edu.sourceId, { included: e.target.checked })
                        }
                      />
                      <span>
                        <strong>
                          {edu.degree}
                          {edu.fieldOfStudy ? `, ${edu.fieldOfStudy}` : ""}
                        </strong>{" "}
                        · {edu.institution}
                      </span>
                    </label>
                    <button
                      type="button"
                      className={`btn btn-ghost btn-sm ${isEditingEdu ? "cv-edit-toggle-active" : ""}`}
                      aria-expanded={isEditingEdu}
                      aria-label={`Edit ${edu.degree} details`}
                      title="Edit degree, field of study, institution, honors, or dates"
                      onClick={() => toggleRecord(setEditingEduIds, edu.sourceId)}
                    >
                      <IconEdit size={13} />
                    </button>
                  </div>

                  {isEditingEdu && (
                    <div className="cv-inline-details-grid">
                      <div className="field">
                        <label htmlFor={`cv-edu-degree-${edu.sourceId}`}>Degree</label>
                        <input
                          id={`cv-edu-degree-${edu.sourceId}`}
                          className="input input-sm"
                          value={edu.degree}
                          onChange={(e) => updateEdu(edu.sourceId, { degree: e.target.value })}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor={`cv-edu-field-${edu.sourceId}`}>Field of study</label>
                        <input
                          id={`cv-edu-field-${edu.sourceId}`}
                          className="input input-sm"
                          value={edu.fieldOfStudy}
                          onChange={(e) =>
                            updateEdu(edu.sourceId, { fieldOfStudy: e.target.value })
                          }
                        />
                      </div>
                      <div className="field">
                        <label htmlFor={`cv-edu-inst-${edu.sourceId}`}>Institution</label>
                        <input
                          id={`cv-edu-inst-${edu.sourceId}`}
                          className="input input-sm"
                          value={edu.institution}
                          onChange={(e) =>
                            updateEdu(edu.sourceId, { institution: e.target.value })
                          }
                        />
                      </div>
                      <div className="field">
                        <label htmlFor={`cv-edu-honors-${edu.sourceId}`}>Honors</label>
                        <input
                          id={`cv-edu-honors-${edu.sourceId}`}
                          className="input input-sm"
                          value={edu.honors}
                          onChange={(e) => updateEdu(edu.sourceId, { honors: e.target.value })}
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {cv.skills.length > 0 && (
        <div className="entry-card">
          <div className="entry-card-header">
            <div>
              <h3>{resolvedLabels.skills}</h3>
              <p className="text-muted">
                {editingSkills
                  ? "Rename skill group labels or individual skill names for this CV."
                  : "Click a saved skill to include or hide it on this CV."}
              </p>
            </div>
            <button
              type="button"
              className={`btn btn-ghost btn-sm ${editingSkills ? "cv-edit-toggle-active" : ""}`}
              aria-expanded={editingSkills}
              onClick={() => setEditingSkills((prev) => !prev)}
              title="Edit skill category labels or skill names"
            >
              <IconEdit size={13} />
              {editingSkills ? "Done" : "Edit"}
            </button>
          </div>

          {editingSkills ? (
            <div className="cv-inline-edit-list">
              {skillCategories.map((category, cIdx) => (
                <div key={`cat-${cIdx}`} className="field">
                  <label htmlFor={`cv-skill-cat-${cIdx}`}>Group label</label>
                  <input
                    id={`cv-skill-cat-${cIdx}`}
                    className="input input-sm"
                    value={category}
                    onChange={(e) => renameSkillCategory(category, e.target.value)}
                  />
                </div>
              ))}
              <div className="cv-inline-edit-divider" />
              {cv.skills.map((skill) => (
                <div key={skill.sourceId} className="cv-inline-skill-row">
                  <input
                    type="checkbox"
                    checked={skill.included}
                    aria-label={`Include ${skill.name}`}
                    onChange={(e) =>
                      onChange({
                        ...cv,
                        skills: cv.skills.map((s) =>
                          s.sourceId === skill.sourceId
                            ? { ...s, included: e.target.checked }
                            : s
                        ),
                      })
                    }
                  />
                  <input
                    className="input input-sm"
                    aria-label={`Skill name for ${skill.sourceId}`}
                    value={skill.name}
                    onChange={(e) =>
                      onChange({
                        ...cv,
                        skills: cv.skills.map((s) =>
                          s.sourceId === skill.sourceId
                            ? { ...s, name: e.target.value }
                            : s
                        ),
                      })
                    }
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="chip-list">
              {cv.skills.map((skill) => (
                <button
                  key={skill.sourceId}
                  type="button"
                  className="chip chip-toggle"
                  aria-pressed={skill.included}
                  onClick={() =>
                    onChange({
                      ...cv,
                      skills: cv.skills.map((s) =>
                        s.sourceId === skill.sourceId
                          ? { ...s, included: !s.included }
                          : s
                      ),
                    })
                  }
                >
                  {skill.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {cv.languages.length > 0 && (
        <div className="entry-card">
          <div className="entry-card-header">
            <div>
              <h3>{resolvedLabels.languages}</h3>
              <p className="text-muted">
                {editingLanguages
                  ? "Translate language names or proficiency labels for this CV."
                  : "Click a saved language to include or hide it on this CV."}
              </p>
            </div>
            <button
              type="button"
              className={`btn btn-ghost btn-sm ${editingLanguages ? "cv-edit-toggle-active" : ""}`}
              aria-expanded={editingLanguages}
              onClick={() => setEditingLanguages((prev) => !prev)}
              title="Edit language names and proficiency labels"
            >
              <IconEdit size={13} />
              {editingLanguages ? "Done" : "Edit"}
            </button>
          </div>

          {editingLanguages ? (
            <div className="cv-inline-edit-list">
              {cv.languages.map((lang) => (
                <div key={lang.sourceId} className="cv-inline-lang-row">
                  <input
                    type="checkbox"
                    checked={lang.included}
                    aria-label={`Include ${lang.name}`}
                    onChange={(e) =>
                      onChange({
                        ...cv,
                        languages: cv.languages.map((l) =>
                          l.sourceId === lang.sourceId
                            ? { ...l, included: e.target.checked }
                            : l
                        ),
                      })
                    }
                  />
                  <input
                    className="input input-sm"
                    aria-label={`Language name ${lang.sourceId}`}
                    placeholder="Language"
                    value={lang.name}
                    onChange={(e) =>
                      onChange({
                        ...cv,
                        languages: cv.languages.map((l) =>
                          l.sourceId === lang.sourceId
                            ? { ...l, name: e.target.value }
                            : l
                        ),
                      })
                    }
                  />
                  <input
                    className="input input-sm"
                    aria-label={`Proficiency ${lang.sourceId}`}
                    placeholder="Proficiency"
                    value={lang.proficiency}
                    onChange={(e) =>
                      onChange({
                        ...cv,
                        languages: cv.languages.map((l) =>
                          l.sourceId === lang.sourceId
                            ? { ...l, proficiency: e.target.value }
                            : l
                        ),
                      })
                    }
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="chip-list">
              {cv.languages.map((lang) => (
                <button
                  key={lang.sourceId}
                  type="button"
                  className="chip chip-toggle"
                  aria-pressed={lang.included}
                  onClick={() =>
                    onChange({
                      ...cv,
                      languages: cv.languages.map((l) =>
                        l.sourceId === lang.sourceId
                          ? { ...l, included: !l.included }
                          : l
                      ),
                    })
                  }
                >
                  {lang.name}
                  {lang.proficiency ? ` (${lang.proficiency})` : ""}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
