import type {
  CvDocument,
  TailoredCustomSection,
  TailoredCustomSectionItem,
  TailoredEducation,
  TailoredExperience,
} from "../../types/domain";

interface CvEditorPanelProps {
  cv: CvDocument;
  onChange: (next: CvDocument) => void;
  mode?: "tailored" | "general";
}

export function CvEditorPanel({
  cv,
  onChange,
  mode = "tailored",
}: CvEditorPanelProps) {
  const customSections = cv.customSections ?? [];
  const isGeneral = mode === "general";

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

  return (
    <div className="section-stack">
      <div className="entry-card">
        <h3>Header & Summary</h3>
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
            <h3>Experience</h3>
            <p className="text-muted">
              {isGeneral
                ? "Toggle entries on/off, reorder them, or refine highlights for this export."
                : "Toggle entries on/off, reorder relevance, or refine wording of highlights."}
            </p>
          </div>
          <div className="item-list">
            {cv.experiences.map((exp, idx) => (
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
            ))}
          </div>
        </div>
      )}

      {customSections.length > 0 && (
        <div className="section-stack">
          <div>
            <h3>Custom Sections</h3>
            <p className="text-muted">
              {isGeneral
                ? "Toggle sections or entries on/off, reorder them, or refine highlights for this export."
                : "Toggle sections or entries on/off, reorder them, or fine-tune tailored highlights."}
            </p>
          </div>
          <div className="item-list">
            {customSections.map((section, sIdx) => (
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

                {section.included && section.items.length > 0 && (
                  <div className="item-list">
                    {section.items.map((item, iIdx) => (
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
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {cv.education.length > 0 && (
        <div className="section-stack">
          <h3>Education</h3>
          <div className="item-list">
            {cv.education.map((edu) => (
              <div key={edu.sourceId} className="entry-card">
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
              </div>
            ))}
          </div>
        </div>
      )}

      {cv.skills.length > 0 && (
        <div className="entry-card">
          <div>
            <h3>Skills</h3>
            <p className="text-muted">
              Click a saved skill to include or hide it on this CV.
            </p>
          </div>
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
        </div>
      )}

      {cv.languages.length > 0 && (
        <div className="entry-card">
          <div>
            <h3>Languages</h3>
            <p className="text-muted">
              Click a saved language to include or hide it on this CV.
            </p>
          </div>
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
        </div>
      )}
    </div>
  );
}
