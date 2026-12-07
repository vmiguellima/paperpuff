import {
  buildShowcaseCssVars,
  type ShowcaseSectionKey,
  type ShowcaseTemplateStyle,
} from "@/lib/templateShowcaseData";

interface MiniCvPreviewProps {
  styleSpec: ShowcaseTemplateStyle;
  size?: "compact" | "full";
}

const SAMPLE_SKILLS: Array<[string, string[]]> = [
  ["Languages", ["TypeScript", "Rust", "SQL"]],
  ["UI & Craft", ["React", "Design Systems", "WCAG AA"]],
];

export function MiniCvPreview({ styleSpec, size = "full" }: MiniCvPreviewProps) {
  const vars = buildShowcaseCssVars(styleSpec);
  const headingClass = `tp-sec-title tp-heading-${styleSpec.headingStyle}`;
  const isCompact = size === "compact";

  const renderHeader = (twoColBand = false) => {
    if (styleSpec.headerStyle === "split") {
      return (
        <header className="tp-header tp-header-split">
          <div>
            <div className="tp-name">Maren Lindqvist</div>
            <div className="tp-role">Staff Product &amp; Desktop Engineer</div>
          </div>
          <div className="tp-split-contact">
            <span>Stockholm, SE</span>
            <span>maren@example.com</span>
            <span>github.com/maren</span>
          </div>
        </header>
      );
    }

    return (
      <header
        className={`tp-header tp-header-${styleSpec.headerStyle} ${
          twoColBand && styleSpec.headerStyle === "centered" ? "tp-header-band" : ""
        }`}
      >
        <div className="tp-name">Maren Lindqvist</div>
        <div className="tp-role">Staff Product &amp; Desktop Engineer</div>
        <div className="tp-contact-row">
          <span>Stockholm, SE</span>
          <span>maren@example.com</span>
          <span>maren.dev</span>
        </div>
      </header>
    );
  };

  const renderSection = (key: ShowcaseSectionKey, inSidebar: boolean) => {
    switch (key) {
      case "summary":
        return (
          <section key="summary" className="tp-section">
            <h4 className={headingClass}>Profile</h4>
            <p className="tp-prose">
              {isCompact
                ? "Product engineer crafting fast, local-first desktop apps with strong typography and zero cloud lock-in."
                : "Product-focused software engineer building fast, local-first desktop and web tools with deep attention to typographic clarity, accessibility, and resilient Rust/TypeScript architecture."}
            </p>
          </section>
        );
      case "experience":
        return (
          <section key="experience" className="tp-section">
            <h4 className={headingClass}>Experience</h4>
            <div className="tp-entry">
              <div className="tp-entry-top">
                <span className="tp-entry-role">Senior Software Engineer</span>
                <span className="tp-entry-date">2022 – Present</span>
              </div>
              <div className="tp-entry-org">Nordic Studio · Stockholm</div>
              <ul className="tp-bullets">
                <li>
                  Architected encrypted local-first Tauri app for 12,000+ users.
                </li>
                {!isCompact && (
                  <li>
                    Led WCAG 2.1 AA accessibility &amp; keyboard navigation overhaul.
                  </li>
                )}
              </ul>
            </div>
            {!isCompact && (
              <div className="tp-entry">
                <div className="tp-entry-top">
                  <span className="tp-entry-role">Frontend Engineer</span>
                  <span className="tp-entry-date">2019 – 2022</span>
                </div>
                <div className="tp-entry-org">Klara Systems · Gothenburg</div>
                <ul className="tp-bullets">
                  <li>
                    Built shared declarative design token system across 6 apps.
                  </li>
                </ul>
              </div>
            )}
          </section>
        );
      case "education":
        return (
          <section key="education" className="tp-section">
            <h4 className={headingClass}>Education</h4>
            <div className="tp-entry">
              <div className="tp-entry-top">
                <span className="tp-entry-role">MSc, Human-Computer Interaction</span>
                <span className="tp-entry-date">2014 – 2019</span>
              </div>
              <div className="tp-entry-org">KTH Royal Institute · With Distinction</div>
            </div>
          </section>
        );
      case "skills":
        return (
          <section key="skills" className="tp-section">
            <h4 className={headingClass}>Skills</h4>
            {styleSpec.skillsStyle === "pills" ? (
              <div className="tp-skills-groups">
                {SAMPLE_SKILLS.map(([cat, items]) => (
                  <div key={cat}>
                    <div className="tp-skill-cat">{cat}</div>
                    <div className="tp-pill-row">
                      {items.map((item) => (
                        <span key={item} className="tp-pill">
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : styleSpec.skillsStyle === "stacked" ? (
              <div className="tp-skills-groups">
                {SAMPLE_SKILLS.map(([cat, items]) => (
                  <div key={cat}>
                    <div className="tp-skill-cat">{cat}</div>
                    <div className="tp-prose">{items.join(", ")}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="tp-skills-inline">
                {SAMPLE_SKILLS.map(([cat, items]) => (
                  <div key={cat} className="tp-prose">
                    <strong>{cat}:</strong> {items.join(", ")}
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      case "languages":
        return (
          <section key="languages" className="tp-section">
            <h4 className={headingClass}>Languages</h4>
            {inSidebar ? (
              <div className="tp-lang-stack">
                <span>Swedish - Native</span>
                <span>English - Fluent</span>
              </div>
            ) : (
              <p className="tp-prose">Swedish (Native) · English (Fluent)</p>
            )}
          </section>
        );
    }
  };

  if (styleSpec.structure === "two-column-sidebar") {
    const fullHeader =
      styleSpec.headerStyle === "accent-banner" ||
      styleSpec.headerStyle === "centered";
    const sideKeys = styleSpec.sectionOrder.filter(
      (k) => k === "skills" || k === "languages"
    );
    const mainKeys = styleSpec.sectionOrder.filter(
      (k) => k === "summary" || k === "experience" || k === "education"
    );

    return (
      <div
        className={`tp-paper ${isCompact ? "is-compact" : ""} ${
          fullHeader ? "has-full-header" : ""
        }`}
        style={vars}
        aria-label="Live CV template preview"
      >
        {fullHeader && renderHeader(true)}
        <div
          className={`tp-two-col ${
            styleSpec.sidebarPosition === "right" ? "is-right" : ""
          }`}
        >
          <aside className="tp-sidebar">
            {!fullHeader && (
              <section className="tp-section">
                <h4 className={headingClass}>Contact</h4>
                <div className="tp-side-contact">
                  <span>Stockholm, SE</span>
                  <span>maren@example.com</span>
                  <span>maren.dev</span>
                </div>
              </section>
            )}
            {sideKeys.map((k) => renderSection(k, true))}
          </aside>
          <div className="tp-main">
            {!fullHeader && (
              <div className="tp-main-head">
                <div className="tp-name">Maren Lindqvist</div>
                <div className="tp-role">Staff Product &amp; Desktop Engineer</div>
                <div className="tp-main-rule" />
              </div>
            )}
            {mainKeys.map((k) => renderSection(k, false))}
          </div>
        </div>
      </div>
    );
  }

  const isBanner = styleSpec.headerStyle === "accent-banner";
  return (
    <div
      className={`tp-paper ${isCompact ? "is-compact" : ""} ${
        isBanner ? "has-full-header" : ""
      }`}
      style={vars}
      aria-label="Live CV template preview"
    >
      {isBanner && renderHeader(false)}
      <div className="tp-single">
        {!isBanner && renderHeader(false)}
        {styleSpec.sectionOrder.map((k) => renderSection(k, false))}
      </div>
    </div>
  );
}
