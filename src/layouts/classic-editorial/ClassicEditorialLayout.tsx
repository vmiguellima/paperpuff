import { resolveCvLabels } from "../../features/cv/cvLanguages";
import { formatDateRange } from "../cvFormatters";
import type { CvLayoutProps } from "../types";
import "./classic-editorial.css";

export function ClassicEditorialLayout({ document, pageSize }: CvLayoutProps) {
  const {
    contact,
    targetRole,
    summary,
    experiences,
    education,
    skills,
    languages,
    customSections = [],
  } = document;
  const labels = resolveCvLabels(document.labels);

  const contactItems = [
    contact.location,
    contact.email,
    contact.phone,
    contact.website,
    contact.linkedin,
    contact.github,
  ]
    .map((s) => s.trim())
    .filter(Boolean);

  const visibleExperiences = experiences.filter((e) => e.included);
  const visibleCustomSections = customSections
    .filter((s) => s.included && s.title.trim())
    .map((s) => ({ ...s, items: s.items.filter((i) => i.included) }))
    .filter((s) => s.items.length > 0);
  const visibleEducation = education.filter((e) => e.included);
  const visibleSkills = skills.filter((s) => s.included);
  const visibleLanguages = languages.filter((l) => l.included);

  // Group skills cleanly by category while preserving user order.
  const skillsByCategory = new Map<string, string[]>();
  for (const skill of visibleSkills) {
    const category = skill.category.trim() || labels.coreSkills;
    const list = skillsByCategory.get(category) ?? [];
    list.push(skill.name);
    skillsByCategory.set(category, list);
  }

  return (
    <article
      className={`cv-paper-sheet ${pageSize === "letter" ? "page-letter" : "page-a4"}`}
      aria-label="CV document preview"
    >
      <header className="ce-header">
        <div className="ce-name">{contact.fullName.trim() || "Your Name"}</div>
        {(targetRole.trim() || contact.headline.trim()) && (
          <div className="ce-headline">
            {targetRole.trim() || contact.headline.trim()}
          </div>
        )}
        {contactItems.length > 0 && (
          <div className="ce-contact-row">
            {contactItems.map((item, idx) => (
              <span key={idx} className="ce-contact-item">
                {item}
              </span>
            ))}
          </div>
        )}
      </header>

      {summary.trim() && (
        <section className="ce-section" aria-label={labels.profile}>
          <h2 className="ce-section-title">{labels.profile}</h2>
          <p className="ce-summary">{summary.trim()}</p>
        </section>
      )}

      {visibleExperiences.length > 0 && (
        <section className="ce-section" aria-label={labels.experience}>
          <h2 className="ce-section-title">{labels.experience}</h2>
          {visibleExperiences.map((exp) => {
            const dates = formatDateRange(
              exp.startDate,
              exp.endDate,
              exp.current,
              labels.present
            );
            const orgParts = [exp.company, exp.location].map((s) => s.trim()).filter(Boolean);
            return (
              <div key={exp.sourceId} className="ce-entry">
                <div className="ce-entry-top">
                  <div className="ce-entry-role">{exp.role}</div>
                  {dates && <div className="ce-entry-dates">{dates}</div>}
                </div>
                {orgParts.length > 0 && (
                  <div className="ce-entry-org">{orgParts.join(" · ")}</div>
                )}
                {exp.highlights.filter((h) => h.trim()).length > 0 && (
                  <ul className="ce-bullets">
                    {exp.highlights
                      .filter((h) => h.trim())
                      .map((bullet, idx) => (
                        <li key={idx}>{bullet}</li>
                      ))}
                  </ul>
                )}
              </div>
            );
          })}
        </section>
      )}

      {visibleCustomSections.map((section) => (
        <section
          key={section.sourceId}
          className="ce-section"
          aria-label={section.title.trim()}
        >
          <h2 className="ce-section-title">{section.title.trim()}</h2>
          {section.items.map((item) => {
            const dates = formatDateRange(
              item.startDate,
              item.endDate,
              item.current,
              labels.present
            );
            const metaParts = [item.subtitle, item.location, item.url]
              .map((s) => s.trim())
              .filter(Boolean);
            const bullets = item.highlights.filter((h) => h.trim());
            return (
              <div key={item.sourceId} className="ce-entry">
                <div className="ce-entry-top">
                  <div className="ce-entry-role">{item.title}</div>
                  {dates && <div className="ce-entry-dates">{dates}</div>}
                </div>
                {metaParts.length > 0 && (
                  <div className="ce-entry-org">{metaParts.join(" · ")}</div>
                )}
                {bullets.length > 0 && (
                  <ul className="ce-bullets">
                    {bullets.map((bullet, idx) => (
                      <li key={idx}>{bullet}</li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </section>
      ))}

      {visibleEducation.length > 0 && (
        <section className="ce-section" aria-label={labels.education}>
          <h2 className="ce-section-title">{labels.education}</h2>
          {visibleEducation.map((edu) => {
            const dates = formatDateRange(
              edu.startDate,
              edu.endDate,
              false,
              labels.present
            );
            const title = edu.fieldOfStudy.trim()
              ? `${edu.degree}, ${edu.fieldOfStudy}`
              : edu.degree;
            const metaParts = [edu.institution, edu.location, edu.honors]
              .map((s) => s.trim())
              .filter(Boolean);
            return (
              <div key={edu.sourceId} className="ce-entry">
                <div className="ce-entry-top">
                  <div className="ce-entry-role">{title}</div>
                  {dates && <div className="ce-entry-dates">{dates}</div>}
                </div>
                {metaParts.length > 0 && (
                  <div className="ce-entry-org">{metaParts.join(" · ")}</div>
                )}
                {edu.highlights.filter((h) => h.trim()).length > 0 && (
                  <ul className="ce-bullets">
                    {edu.highlights
                      .filter((h) => h.trim())
                      .map((bullet, idx) => (
                        <li key={idx}>{bullet}</li>
                      ))}
                  </ul>
                )}
              </div>
            );
          })}
        </section>
      )}

      {skillsByCategory.size > 0 && (
        <section className="ce-section" aria-label={labels.skills}>
          <h2 className="ce-section-title">{labels.skills}</h2>
          <div className="ce-skills-list">
            {Array.from(skillsByCategory.entries()).map(([category, items]) => (
              <div key={category} className="ce-skill-row">
                <span className="ce-skill-cat">{category}: </span>
                <span>{items.join(", ")}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {visibleLanguages.length > 0 && (
        <section className="ce-section" aria-label={labels.languages}>
          <h2 className="ce-section-title">{labels.languages}</h2>
          <p className="ce-languages">
            {visibleLanguages
              .map((l) => (l.proficiency.trim() ? `${l.name} (${l.proficiency})` : l.name))
              .join("   ·   ")}
          </p>
        </section>
      )}
    </article>
  );
}
