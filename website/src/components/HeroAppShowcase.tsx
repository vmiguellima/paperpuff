"use client";

import { useState } from "react";
import { PaperPuffMiniMark } from "./BrandMark";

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

const DEMO_SCENARIOS: DemoScenario[] = [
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
    quip: "Your CV, but wearing the right outfit.",
  },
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
  const [activeId, setActiveId] = useState<string>(DEMO_SCENARIOS[0].id);
  const scenario =
    DEMO_SCENARIOS.find((s) => s.id === activeId) ?? DEMO_SCENARIOS[0];

  return (
    <div className="hero-art" aria-label="Interactive PaperPuff desktop app preview">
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
            aria-label="Try sample job roles"
          >
            {DEMO_SCENARIOS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={item.id === scenario.id}
                className="window-role-tab"
                onClick={() => setActiveId(item.id)}
              >
                {item.chipLabel}
              </button>
            ))}
          </div>

          <div className="window-dots" aria-hidden="true">
            <i />
            <i />
            <i />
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
            <span className="export-button">⇩ &nbsp; Preview and export PDF</span>
          </article>
        </div>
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
        still you
      </div>
      <div className="quip">{scenario.quip}</div>
    </div>
  );
}
