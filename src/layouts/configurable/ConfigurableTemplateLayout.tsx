import { Fragment } from "react";
import { resolveCvLabels } from "../../features/cv/cvLanguages";
import type { CvSectionKey, CvTemplateStyle } from "../../types/domain";
import {
  formatDateRange,
  formatLanguageLabel,
  getContactItems,
  groupSkillsByCategory,
} from "../cvFormatters";
import {
  buildSafeTemplateCssVars,
  CLASSIC_EDITORIAL_STYLE,
  normalizeSectionOrder,
  sanitizeParagraphAlignment,
} from "../templateStyleTokens";
import type { CvLayoutProps } from "../types";
import "./configurable-template.css";

interface ConfigurableTemplateLayoutProps extends CvLayoutProps {
  styleSpec?: CvTemplateStyle;
}

/**
 * Safe, declarative CV preview renderer supporting both single-column and two-column sidebar layouts,
 * 4 header styles, 4 section heading styles, 3 skill styles, 3 font pairings, 4 paragraph alignments,
 * custom palettes, spacing density, and custom section ordering - matching `styled_renderer.rs` 1:1
 * with zero raw HTML/CSS injection.
 */
export function ConfigurableTemplateLayout({
  document,
  pageSize,
  customStyle,
  styleSpec,
}: ConfigurableTemplateLayoutProps) {
  const style = styleSpec ?? customStyle ?? CLASSIC_EDITORIAL_STYLE;
  const cssVars = buildSafeTemplateCssVars(style);
  const sectionOrder = normalizeSectionOrder(style.sectionOrder);
  const paragraphAlignment = sanitizeParagraphAlignment(style.typography.paragraphAlignment);
  const labels = resolveCvLabels(document.labels);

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
  const contactItems = getContactItems(contact);
  const displayName = contact.fullName.trim() || "Your Name";
  const displayHeadline = targetRole.trim() || contact.headline.trim();

  const visibleExperiences = experiences.filter((e) => e.included);
  const visibleCustomSections = customSections
    .filter((s) => s.included && s.title.trim())
    .map((s) => ({ ...s, items: s.items.filter((i) => i.included) }))
    .filter((s) => s.items.length > 0);
  const visibleEducation = education.filter((e) => e.included);
  const groupedSkills = groupSkillsByCategory(skills, labels.coreSkills);
  const visibleLanguages = languages.filter((l) => l.included);

  const headingClass = `ct-section-title ct-heading-${style.sectionHeadingStyle}`;
  const alignClass = `ct-align-${paragraphAlignment}`;
  const bulletClass = `ct-bullets ct-bullet-${style.bulletStyle} ${alignClass}`;

  const renderFullHeader = (forTwoColumnBand = false) => {
    if (style.headerStyle === "split") {
      return (
        <header className="ct-header ct-header-split">
          <div className="ct-header-split-left">
            <div className="ct-name">{displayName}</div>
            {displayHeadline && <div className="ct-headline">{displayHeadline}</div>}
          </div>
          {contactItems.length > 0 && (
            <div className="ct-header-split-right">
              {contactItems.map((item, idx) => (
                <span key={idx}>{item}</span>
              ))}
            </div>
          )}
        </header>
      );
    }

    const headerClasses = [
      "ct-header",
      `ct-header-${style.headerStyle}`,
      forTwoColumnBand && style.headerStyle === "centered" ? "ct-header-full-band" : "",
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <header className={headerClasses}>
        <div className="ct-name">{displayName}</div>
        {displayHeadline && <div className="ct-headline">{displayHeadline}</div>}
        {contactItems.length > 0 && (
          <div className="ct-contact-row">
            {contactItems.map((item, idx) => (
              <span key={idx} className="ct-contact-item">
                {item}
              </span>
            ))}
          </div>
        )}
      </header>
    );
  };

  const renderSection = (key: CvSectionKey, inSidebar: boolean) => {
    switch (key) {
      case "summary": {
        const paragraphs = summary
          .split(/\n+/)
          .map((p) => p.trim())
          .filter(Boolean);
        if (paragraphs.length === 0) return null;
        return (
          <section key="summary" className="ct-section" aria-label={labels.profile}>
            <h2 className={headingClass}>{labels.profile}</h2>
            <div className="ct-summary-group">
              {paragraphs.map((paragraph, idx) => (
                <p key={idx} className={`ct-summary ${alignClass}`}>
                  {paragraph}
                </p>
              ))}
            </div>
          </section>
        );
      }

      case "experience":
        if (visibleExperiences.length === 0) return null;
        return (
          <section key="experience" className="ct-section" aria-label={labels.experience}>
            <h2 className={headingClass}>{labels.experience}</h2>
            {visibleExperiences.map((exp) => {
              const dates = formatDateRange(
                exp.startDate,
                exp.endDate,
                exp.current,
                labels.present
              );
              const orgParts = [exp.company, exp.location]
                .map((s) => s.trim())
                .filter(Boolean);
              const bullets = exp.highlights.filter((h) => h.trim());
              return (
                <div key={exp.sourceId} className="ct-entry">
                  <div className="ct-entry-top">
                    <div className="ct-entry-role">{exp.role}</div>
                    {dates && <div className="ct-entry-dates">{dates}</div>}
                  </div>
                  {orgParts.length > 0 && (
                    <div className="ct-entry-org">{orgParts.join(" · ")}</div>
                  )}
                  {bullets.length > 0 && (
                    <ul className={bulletClass}>
                      {bullets.map((bullet, idx) => (
                        <li key={idx}>{bullet}</li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </section>
        );

      case "custom-sections":
        if (visibleCustomSections.length === 0) return null;
        return (
          <Fragment key="custom-sections">
            {visibleCustomSections.map((section) => (
              <section
                key={section.sourceId}
                className="ct-section"
                aria-label={section.title.trim()}
              >
                <h2 className={headingClass}>{section.title.trim()}</h2>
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
                    <div key={item.sourceId} className="ct-entry">
                      <div className="ct-entry-top">
                        <div className="ct-entry-role">{item.title}</div>
                        {dates && <div className="ct-entry-dates">{dates}</div>}
                      </div>
                      {metaParts.length > 0 && (
                        <div className="ct-entry-org">{metaParts.join(" · ")}</div>
                      )}
                      {bullets.length > 0 && (
                        <ul className={bulletClass}>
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
          </Fragment>
        );

      case "education":
        if (visibleEducation.length === 0) return null;
        return (
          <section key="education" className="ct-section" aria-label={labels.education}>
            <h2 className={headingClass}>{labels.education}</h2>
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
              const bullets = edu.highlights.filter((h) => h.trim());
              return (
                <div key={edu.sourceId} className="ct-entry">
                  <div className="ct-entry-top">
                    <div className="ct-entry-role">{title}</div>
                    {dates && <div className="ct-entry-dates">{dates}</div>}
                  </div>
                  {metaParts.length > 0 && (
                    <div className="ct-entry-org">{metaParts.join(" · ")}</div>
                  )}
                  {bullets.length > 0 && (
                    <ul className={bulletClass}>
                      {bullets.map((bullet, idx) => (
                        <li key={idx}>{bullet}</li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </section>
        );

      case "skills":
        if (groupedSkills.length === 0) return null;
        return (
          <section key="skills" className="ct-section" aria-label={labels.skills}>
            <h2 className={headingClass}>{labels.skills}</h2>
            {style.skillsStyle === "pills" ? (
              <div className="ct-skills-pills-wrap">
                {groupedSkills.map(([category, items]) => (
                  <div key={category}>
                    <div className="ct-skill-group-title">{category}</div>
                    <div className="ct-pills-row">
                      {items.map((item, idx) => (
                        <span key={`${category}-${idx}`} className="ct-skill-pill">
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : style.skillsStyle === "stacked" ? (
              <div className="ct-skills-stacked">
                {groupedSkills.map(([category, items]) => (
                  <div key={category}>
                    <div className="ct-skill-group-title">{category}</div>
                    <div>{items.join(", ")}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="ct-skills-inline">
                {groupedSkills.map(([category, items]) => (
                  <div key={category}>
                    <span className="ct-skill-cat">{category}: </span>
                    <span>{items.join(", ")}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        );

      case "languages":
        if (visibleLanguages.length === 0) return null;
        return (
          <section key="languages" className="ct-section" aria-label={labels.languages}>
            <h2 className={headingClass}>{labels.languages}</h2>
            {inSidebar ? (
              <div className="ct-languages-stacked">
                {visibleLanguages.map((lang) => (
                  <div key={lang.sourceId}>
                    {lang.proficiency.trim()
                      ? `${lang.name} - ${lang.proficiency}`
                      : lang.name}
                  </div>
                ))}
              </div>
            ) : (
              <p className={`ct-languages-inline ${alignClass}`}>
                {visibleLanguages.map(formatLanguageLabel).join("   ·   ")}
              </p>
            )}
          </section>
        );
    }
  };

  if (style.structure === "two-column-sidebar") {
    const fullWidthHeader =
      style.headerStyle === "accent-banner" || style.headerStyle === "centered";
    const sidebarKeys = sectionOrder.filter(
      (k) => k === "skills" || k === "languages"
    );
    const mainKeys = sectionOrder.filter(
      (k) =>
        k === "summary" ||
        k === "experience" ||
        k === "custom-sections" ||
        k === "education"
    );

    return (
      <article
        className={`cv-paper-sheet ct-sheet ${
          pageSize === "letter" ? "page-letter" : "page-a4"
        } ${fullWidthHeader ? "ct-has-full-header" : ""}`}
        style={cssVars}
        aria-label="CV document preview"
      >
        {fullWidthHeader && renderFullHeader(true)}

        <div
          className={`ct-two-col-grid ${
            style.sidebarPosition === "right" ? "ct-sidebar-right" : ""
          }`}
        >
          <aside className="ct-sidebar-col" aria-label="CV sidebar">
            {!fullWidthHeader && contactItems.length > 0 && (
              <section className="ct-section" aria-label={labels.contact}>
                <h2 className={headingClass}>{labels.contact}</h2>
                <div className="ct-sidebar-contact-list">
                  {contactItems.map((item, idx) => (
                    <div key={idx}>{item}</div>
                  ))}
                </div>
              </section>
            )}
            {sidebarKeys.map((key) => renderSection(key, true))}
          </aside>

          <div className="ct-main-col">
            {!fullWidthHeader && (
              <header className="ct-main-col-header">
                <div className="ct-name">{displayName}</div>
                {displayHeadline && (
                  <div className="ct-headline">{displayHeadline}</div>
                )}
                <div className="ct-main-col-rule" />
              </header>
            )}
            {mainKeys.map((key) => renderSection(key, false))}
          </div>
        </div>
      </article>
    );
  }

  // Single-column structure
  const isBanner = style.headerStyle === "accent-banner";
  return (
    <article
      className={`cv-paper-sheet ct-sheet ${
        pageSize === "letter" ? "page-letter" : "page-a4"
      } ${isBanner ? "ct-has-banner" : ""}`}
      style={cssVars}
      aria-label="CV document preview"
    >
      {isBanner && renderFullHeader(false)}
      <div className="ct-single-body">
        {!isBanner && renderFullHeader(false)}
        {sectionOrder.map((key) => renderSection(key, false))}
      </div>
    </article>
  );
}
