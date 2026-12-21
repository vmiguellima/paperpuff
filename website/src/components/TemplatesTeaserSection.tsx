"use client";

import Link from "next/link";
import { useState } from "react";
import { SHOWCASE_PRESETS } from "@/lib/templateShowcaseData";
import { MiniCvPreview } from "./MiniCvPreview";

const AI_TEASER_PRESETS = SHOWCASE_PRESETS.filter((p) => p.badgeTone === "ai");

export function TemplatesTeaserSection() {
  const [aiIndex, setAiIndex] = useState(0);
  const classic = SHOWCASE_PRESETS[0];
  const executive = SHOWCASE_PRESETS[1];
  const activeAi = AI_TEASER_PRESETS[aiIndex] ?? AI_TEASER_PRESETS[0];

  return (
    <section className="templates-teaser" id="templates">
      <div className="wrap">
        <div className="section-heading">
          <span className="section-pill">✦ Built-in + AI Template Studio</span>
          <h2>Pick a resume or CV template. Style every detail.</h2>
          <p>
            Use the same ATS-friendly templates across your general resume and
            tailored applications - start with <strong>Classic Editorial</strong>{" "}
            or two-column <strong>Modern Executive</strong>, adjust colors,
            fonts, paragraph alignment, and section order visually, or prompt AI
            for a print-safe template with exact PDF parity.
          </p>
        </div>

        <div className="teaser-cards">
          {/* Card 1: Classic Editorial */}
          <article className="teaser-card">
            <div className="teaser-preview-stage">
              <MiniCvPreview styleSpec={classic.style} size="compact" />
            </div>
            <div className="teaser-card-body">
              <div className="teaser-card-top">
                <h3>{classic.name}</h3>
                <span className="teaser-badge">Built-in</span>
              </div>
              <p>
                Clean single-column Swiss typography with effortless hierarchy
                and ATS-friendly structure.
              </p>
            </div>
          </article>

          {/* Card 2: Modern Executive */}
          <article className="teaser-card is-highlighted">
            <div className="teaser-preview-stage">
              <MiniCvPreview styleSpec={executive.style} size="compact" />
            </div>
            <div className="teaser-card-body">
              <div className="teaser-card-top">
                <h3>{executive.name}</h3>
                <span className="teaser-badge is-new">New built-in</span>
              </div>
              <p>
                Refined two-column sidebar layout pairing editorial serif
                headings with categorized skill pills.
              </p>
            </div>
          </article>

          {/* Card 3: Interactive AI & Custom Studio */}
          <article className="teaser-card">
            <div className="teaser-preview-stage">
              <MiniCvPreview styleSpec={activeAi.style} size="compact" />
            </div>
            <div className="teaser-card-body">
              <div className="teaser-card-top">
                <h3>Custom &amp; AI Studio</h3>
                <span className="teaser-badge is-ai">✦ AI Styled</span>
              </div>
              <p>
                Describe any mood or tweak every visual token live - zero raw
                HTML/CSS, WCAG AA contrast checked.
              </p>
              <div className="teaser-chip-row" role="group" aria-label="Try AI style presets">
                {AI_TEASER_PRESETS.map((preset, idx) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={`teaser-chip ${idx === aiIndex ? "is-active" : ""}`}
                    onClick={() => setAiIndex(idx)}
                  >
                    <i
                      aria-hidden="true"
                      style={{ background: preset.style.accent }}
                    />
                    {preset.name}
                  </button>
                ))}
              </div>
            </div>
          </article>
        </div>

        <div className="teaser-cta-row">
          <Link href="/templates" className="button">
            Explore Template Studio &amp; try the live playground →
          </Link>
        </div>
      </div>
    </section>
  );
}
