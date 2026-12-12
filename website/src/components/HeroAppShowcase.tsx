"use client";

import { useState } from "react";
import { PaperPuffMiniMark } from "./BrandMark";

type HeroMode = "builder" | "tailor";
type BuilderLayout = "classic" | "executive";
type BuilderSectionKey =
  | "summary"
  | "experience"
  | "opensource"
  | "speaking"
  | "skills";

interface DemoScenario {
  id: string;
  chipLabel: string;
  jobTitle: string;
  company: string;
  requirements: string[];
  matched: string[];
  honestGap: string;
  quip: string;
}

const BUILDER_SECTION_OPTIONS: { key: BuilderSectionKey; label: string }[] = [
  { key: "summary", label: "Summary" },
  { key: "experience", label: "Experience" },
  { key: "opensource", label: "Open Source" },
  { key: "speaking", label: "Speaking" },
  { key: "skills", label: "Skills" },
];

const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: "frontend",
    chipLabel: "Frontend Eng",
    jobTitle: "Senior Frontend Engineer",
    company: "Fjord Studio · Hybrid",
    requirements: [
      "TypeScript & React",
      "WCAG accessibility",
      "Design systems",
      "WebGL shaders",
    ],
    matched: [
      "TypeScript & React",
      "WCAG accessibility",
      "Design systems",
    ],
    honestGap: "WebGL shaders (flagged, not added)",
    quip: "Real commits. Zero buzzword fluff.",
  },
  {
    id: "pmm",
    chipLabel: "Product Marketing",
    jobTitle: "Product Marketing Manager",
    company: "Small Planet · Remote",
    requirements: [
      "Product marketing",
      "Go-to-market (GTM)",
      "Cross-functional launches",
      "Analytics & reporting",
    ],
    matched: [
      "Product marketing",
      "Go-to-market (GTM)",
      "Analytics & reporting",
    ],
    honestGap: "Paid TV campaigns (flagged, not added)",
    quip: "Your CV, wearing the right outfit.",
  },
  {
    id: "ops",
    chipLabel: "Operations",
    jobTitle: "Operations Lead",
    company: "BrightCo · Berlin",
    requirements: [
      "Process automation",
      "Vendor management",
      "Quarterly forecasting",
      "ISO 27001 auditing",
    ],
    matched: [
      "Process automation",
      "Vendor management",
      "Quarterly forecasting",
    ],
    honestGap: "ISO 27001 auditing (flagged, not added)",
    quip: "Tailored in seconds. Still 100% honest.",
  },
];

export function HeroAppShowcase() {
  const [mode, setMode] = useState<HeroMode>("builder");
  const [sections, setSections] = useState<Record<BuilderSectionKey, boolean>>({
    summary: true,
    experience: true,
    opensource: true,
    speaking: false,
    skills: true,
  });
  const [builderLayout, setBuilderLayout] = useState<BuilderLayout>("classic");
  const [activeId, setActiveId] = useState<string>(DEMO_SCENARIOS[0].id);

  const scenario =
    DEMO_SCENARIOS.find((s) => s.id === activeId) ?? DEMO_SCENARIOS[0];

  const toggleSection = (key: BuilderSectionKey) => {
    setSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const activeQuip =
    mode === "builder" ? "Build once. Craft for every role." : scenario.quip;

  const hasAnySection =
    sections.summary ||
    sections.experience ||
    sections.opensource ||
    sections.speaking;

  return (
    <div
      className="hero-art"
      aria-label="Interactive PaperPuff desktop app preview"
    >
      <div className="blob" aria-hidden="true" />

      <div className="app-window">
        <div className="window-bar">
          <div className="window-logo">
            <PaperPuffMiniMark />
            <span>PaperPuff desktop</span>
          </div>

          <div
            className="window-role-tabs"
            role="tablist"
            aria-label="Choose PaperPuff mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "builder"}
              className="window-role-tab"
              onClick={() => setMode("builder")}
            >
              ▤ Build CV
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "tailor"}
              className="window-role-tab"
              onClick={() => setMode("tailor")}
            >
              ✦ Tailor to Job
            </button>
          </div>

          <div className="window-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
        </div>

        {mode === "builder" ? (
          <div className="window-content">
            <article className="job-card">
              <div className="mini-heading">
                <span className="mini-icon" aria-hidden="true">
                  ▣
                </span>
                <span>Master Profile</span>
              </div>
              <div className="job-title">Maren Lindqvist</div>
              <div className="company">Saved locally · No AI needed</div>

              <p className="card-label">Toggle sections</p>
              <div
                className="hero-builder-toggles"
                role="group"
                aria-label="Toggle CV sections"
              >
                {BUILDER_SECTION_OPTIONS.map((opt) => {
                  const isOn = sections[opt.key];
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      aria-pressed={isOn}
                      className={`hero-builder-chip ${isOn ? "is-on" : ""}`}
                      onClick={() => toggleSection(opt.key)}
                    >
                      <span className="hero-builder-dot" aria-hidden="true">
                        ✓
                      </span>
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="hero-builder-layout-wrap">
                <p className="card-label">Layout</p>
                <div
                  className="hero-layout-switch"
                  role="group"
                  aria-label="Choose General CV layout"
                >
                  <button
                    type="button"
                    aria-pressed={builderLayout === "classic"}
                    className={`hero-layout-btn ${
                      builderLayout === "classic" ? "is-active" : ""
                    }`}
                    onClick={() => setBuilderLayout("classic")}
                  >
                    Classic
                  </button>
                  <button
                    type="button"
                    aria-pressed={builderLayout === "executive"}
                    className={`hero-layout-btn ${
                      builderLayout === "executive" ? "is-active" : ""
                    }`}
                    onClick={() => setBuilderLayout("executive")}
                  >
                    Sidebar
                  </button>
                </div>
              </div>
            </article>

            <div className="arrow-swap" aria-hidden="true">
              ➜
            </div>

            <article className="cv-card">
              <div className="mini-heading hero-cv-head-row">
                <span className="hero-cv-head-left">
                  <span className="mini-icon" aria-hidden="true">
                    ▤
                  </span>
                  <span>Your General CV</span>
                </span>
                <span className="hero-cv-meta">
                  A4 · {builderLayout === "executive" ? "Sidebar" : "Classic"}
                </span>
              </div>

              <span className="match-pill">Zero AI needed · 100% offline</span>

              <div
                className={`hero-mini-sheet ${
                  builderLayout === "executive" ? "is-sidebar" : ""
                }`}
              >
                {builderLayout === "executive" ? (
                  <div className="hero-sheet-grid">
                    <div className="hero-sheet-aside">
                      <div className="hero-sheet-name is-serif">
                        Maren Lindqvist
                      </div>
                      <div className="hero-sheet-sub">Stockholm</div>
                      {sections.skills && (
                        <div className="hero-sheet-pills">
                          <span>TS</span>
                          <span>Rust</span>
                          <span>React</span>
                        </div>
                      )}
                    </div>
                    <div className="hero-sheet-main">
                      {sections.summary && (
                        <div className="hero-sheet-sec">
                          <div className="hero-sheet-h is-bar">Summary</div>
                          <p>Product-minded engineer in TS, React &amp; Rust.</p>
                        </div>
                      )}
                      {sections.experience && (
                        <div className="hero-sheet-sec">
                          <div className="hero-sheet-h is-bar">Experience</div>
                          <p>
                            <strong>Senior Engineer</strong> · Nordic Studio
                          </p>
                        </div>
                      )}
                      {sections.opensource && (
                        <div className="hero-sheet-sec">
                          <div className="hero-sheet-h is-bar">Open Source</div>
                          <p>
                            <strong>paperpuff-pdf</strong> · Rust vector PDF
                          </p>
                        </div>
                      )}
                      {sections.speaking && (
                        <div className="hero-sheet-sec">
                          <div className="hero-sheet-h is-bar">Speaking</div>
                          <p>Local-First UX · EuroRust 2025</p>
                        </div>
                      )}
                      {!hasAnySection && (
                        <p className="hero-sheet-empty">
                          Toggle a section on the left.
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="hero-sheet-top">
                      <div className="hero-sheet-name">Maren Lindqvist</div>
                      <div className="hero-sheet-sub">
                        Staff Frontend &amp; Desktop Engineer · Stockholm
                      </div>
                    </div>
                    {sections.summary && (
                      <div className="hero-sheet-sec">
                        <div className="hero-sheet-h">Summary</div>
                        <p>
                          Product-minded engineer in TypeScript, React &amp;
                          Rust.
                        </p>
                      </div>
                    )}
                    {sections.experience && (
                      <div className="hero-sheet-sec">
                        <div className="hero-sheet-h">Experience</div>
                        <p>
                          <strong>Senior Engineer</strong> · Nordic Studio
                          (2022–Now)
                        </p>
                      </div>
                    )}
                    {sections.opensource && (
                      <div className="hero-sheet-sec">
                        <div className="hero-sheet-h">Open Source</div>
                        <p>
                          <strong>paperpuff-pdf</strong> · Rust vector PDF
                          engine
                        </p>
                      </div>
                    )}
                    {sections.speaking && (
                      <div className="hero-sheet-sec">
                        <div className="hero-sheet-h">Speaking</div>
                        <p>Local-First Desktop UX · EuroRust 2025</p>
                      </div>
                    )}
                    {sections.skills && (
                      <div className="hero-sheet-sec">
                        <div className="hero-sheet-h">Skills</div>
                        <p>TypeScript · Rust · React · Tauri · WCAG AA</p>
                      </div>
                    )}
                    {!hasAnySection && !sections.skills && (
                      <p className="hero-sheet-empty">
                        Toggle a section on the left.
                      </p>
                    )}
                  </div>
                )}
              </div>

              <span className="export-button">
                ⇩ &nbsp; Preview &amp; export PDF
              </span>
            </article>
          </div>
        ) : (
          <>
            <div className="hero-tailor-strip">
              <span className="hero-tailor-strip-label">
                Try a target role:
              </span>
              <div
                className="hero-tailor-role-pills"
                role="tablist"
                aria-label="Try sample job roles"
              >
                {DEMO_SCENARIOS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={item.id === scenario.id}
                    className={`hero-tailor-role-pill ${
                      item.id === scenario.id ? "is-active" : ""
                    }`}
                    onClick={() => setActiveId(item.id)}
                  >
                    {item.chipLabel}
                  </button>
                ))}
              </div>
            </div>

            <div className="window-content">
              <article className="job-card">
                <div className="mini-heading">
                  <span className="mini-icon" aria-hidden="true">
                    ▣
                  </span>
                  <span>Job listing</span>
                </div>
                <div className="job-title">{scenario.jobTitle}</div>
                <div className="company">{scenario.company}</div>
                <p className="card-label">What they&apos;re looking for</p>
                <ul className="job-points">
                  {scenario.requirements.map((req) => (
                    <li key={req}>{req}</li>
                  ))}
                </ul>
              </article>

              <div className="arrow-swap" aria-hidden="true">
                ➜
              </div>

              <article className="cv-card">
                <div className="mini-heading">
                  <span className="mini-icon" aria-hidden="true">
                    ▤
                  </span>
                  <span>Your tailored CV</span>
                </div>
                <div className="cv-lines" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </div>
                <span className="match-pill">Verified from your profile</span>
                <div className="match-list">
                  {scenario.matched.map((item) => (
                    <span key={item}>
                      <i className="check" aria-hidden="true">
                        ✓
                      </i>
                      {item}
                    </span>
                  ))}
                </div>
                <div className="gap-note">
                  <strong>Gap check:</strong> {scenario.honestGap}
                </div>
                <span className="export-button">
                  ⇩ &nbsp; Preview and export PDF
                </span>
              </article>
            </div>
          </>
        )}
      </div>

      {/* Provided cheerful PaperPuff mascot with briefcase */}
      <img
        src="/images/paperpuff-mascot.png"
        alt="PaperPuff, a cheerful CV mascot carrying a lime briefcase"
        className="mascot-img"
        width={185}
        height={183}
      />

      <div className="sticker">
        100%
        <br />
        free &amp;
        <br />
        still you
      </div>
      <div className="quip">{activeQuip}</div>
    </div>
  );
}
