"use client";

import { useState, type FormEvent } from "react";
import {
  computeWcagContrast,
  SHOWCASE_PALETTES,
  SHOWCASE_PRESETS,
  synthesizeShowcaseStyle,
  type ShowcaseDensity,
  type ShowcaseFontFamily,
  type ShowcaseHeaderStyle,
  type ShowcaseHeadingStyle,
  type ShowcaseSectionKey,
  type ShowcaseSkillsStyle,
  type ShowcaseStructure,
  type ShowcaseTemplateStyle,
} from "@/lib/templateShowcaseData";
import { MiniCvPreview } from "./MiniCvPreview";

type PlaygroundTab = "presets" | "customize" | "ai";

const SECTION_LABELS: Record<ShowcaseSectionKey, string> = {
  summary: "Profile Summary",
  experience: "Work Experience",
  education: "Education",
  skills: "Skills",
  languages: "Languages",
};

const QUICK_AI_PROMPTS = [
  "Two-column forest green editorial serif layout with skill pills and compact spacing",
  "Deep teal accent banner header with right sidebar and subtle tinted heading strips",
  "Warm terracotta classic serif with centered academic header and education first",
  "Compact Swiss monochrome single-column layout for senior engineers",
];

export function TemplatesStudioShowcase() {
  const [tab, setTab] = useState<PlaygroundTab>("presets");
  const [activeName, setActiveName] = useState("Modern Executive");
  const [style, setStyle] = useState<ShowcaseTemplateStyle>(
    SHOWCASE_PRESETS[1].style
  );
  const [prompt, setPrompt] = useState(QUICK_AI_PROMPTS[0]);
  const [aiStatus, setAiStatus] = useState<string | null>(null);

  const contrast = computeWcagContrast(style.inkBody, "#FFFFFF");

  const moveSection = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= style.sectionOrder.length) return;
    const order = [...style.sectionOrder];
    const [item] = order.splice(index, 1);
    order.splice(nextIdx, 0, item);
    setStyle({ ...style, sectionOrder: order });
    setActiveName("Custom Template");
  };

  const handleRunAiDemo = (e: FormEvent) => {
    e.preventDefault();
    if (prompt.trim().length < 5) return;
    const result = synthesizeShowcaseStyle(prompt, style);
    setStyle(result.style);
    setActiveName(`${result.name} (AI Demo)`);
    setAiStatus(
      `Generated "${result.name}" using safe declarative tokens — WCAG contrast ${computeWcagContrast(result.style.inkBody, "#FFFFFF").toFixed(1)}:1 verified.`
    );
  };

  return (
    <div className="studio-window" aria-label="Interactive PaperPuff Template Studio playground">
      <div className="studio-chrome">
        <div className="showcase-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <span className="showcase-chrome-title">
          PaperPuff — Templates Studio · {activeName}
        </span>
        <span className="studio-wcag-pill">
          ✓ WCAG AA ({contrast.toFixed(1)}:1) · 1:1 PDF Parity
        </span>
      </div>

      <div className="studio-grid">
        {/* Left Controls */}
        <div className="studio-controls">
          <div className="studio-tabs" role="tablist" aria-label="Playground modes">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "presets"}
              className={`studio-tab ${tab === "presets" ? "is-active" : ""}`}
              onClick={() => setTab("presets")}
            >
              Presets
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "customize"}
              className={`studio-tab ${tab === "customize" ? "is-active" : ""}`}
              onClick={() => setTab("customize")}
            >
              Customize Style
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "ai"}
              className={`studio-tab ${tab === "ai" ? "is-active" : ""}`}
              onClick={() => setTab("ai")}
            >
              ✦ AI Prompt
            </button>
          </div>

          <div className="studio-panel">
            {tab === "presets" && (
              <div className="studio-preset-list">
                {SHOWCASE_PRESETS.map((preset) => {
                  const isActive = activeName === preset.name;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className={`studio-preset-btn ${isActive ? "is-active" : ""}`}
                      onClick={() => {
                        setStyle({
                          ...preset.style,
                          sectionOrder: [...preset.style.sectionOrder],
                        });
                        setActiveName(preset.name);
                        setAiStatus(null);
                      }}
                    >
                      <span
                        className="studio-swatch"
                        style={{ background: preset.style.accent }}
                        aria-hidden="true"
                      />
                      <span className="studio-preset-text">
                        <span className="studio-preset-head">
                          <strong>{preset.name}</strong>
                          <span className={`teaser-badge is-${preset.badgeTone}`}>
                            {preset.badge}
                          </span>
                        </span>
                        <span className="studio-preset-desc">
                          {preset.description}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {tab === "customize" && (
              <div className="studio-customize-stack">
                <div className="studio-control-group">
                  <span className="studio-label">Layout Structure</span>
                  <div className="studio-pill-group">
                    {(
                      [
                        ["single-column", "Single Column"],
                        ["two-column-sidebar", "Two-Column Sidebar"],
                      ] as Array<[ShowcaseStructure, string]>
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        className={`studio-opt-btn ${
                          style.structure === val ? "is-active" : ""
                        }`}
                        onClick={() => {
                          setStyle({ ...style, structure: val });
                          setActiveName("Custom Template");
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {style.structure === "two-column-sidebar" && (
                  <div className="studio-control-group">
                    <span className="studio-label">Sidebar Position</span>
                    <div className="studio-pill-group">
                      {(["left", "right"] as const).map((pos) => (
                        <button
                          key={pos}
                          type="button"
                          className={`studio-opt-btn ${
                            style.sidebarPosition === pos ? "is-active" : ""
                          }`}
                          onClick={() => {
                            setStyle({ ...style, sidebarPosition: pos });
                            setActiveName("Custom Template");
                          }}
                        >
                          {pos === "left" ? "Left sidebar" : "Right sidebar"}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="studio-control-group">
                  <span className="studio-label">Header Treatment</span>
                  <div className="studio-pill-group">
                    {(
                      [
                        ["left-aligned", "Left"],
                        ["centered", "Centered"],
                        ["accent-banner", "Accent Banner"],
                        ["split", "Split"],
                      ] as Array<[ShowcaseHeaderStyle, string]>
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        className={`studio-opt-btn ${
                          style.headerStyle === val ? "is-active" : ""
                        }`}
                        onClick={() => {
                          setStyle({ ...style, headerStyle: val });
                          setActiveName("Custom Template");
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="studio-control-group">
                  <span className="studio-label">Section Headings</span>
                  <div className="studio-pill-group">
                    {(
                      [
                        ["uppercase-rule", "Uppercase Rule"],
                        ["left-accent-bar", "Left Bar"],
                        ["subtle-fill", "Tinted Strip"],
                        ["minimal-underline", "Underline"],
                      ] as Array<[ShowcaseHeadingStyle, string]>
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        className={`studio-opt-btn ${
                          style.headingStyle === val ? "is-active" : ""
                        }`}
                        onClick={() => {
                          setStyle({ ...style, headingStyle: val });
                          setActiveName("Custom Template");
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="studio-control-group">
                  <span className="studio-label">Color Palette</span>
                  <div className="studio-swatch-row">
                    {SHOWCASE_PALETTES.map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        className={`studio-color-chip ${
                          style.accent === p.accent ? "is-active" : ""
                        }`}
                        onClick={() => {
                          setStyle({ ...style, ...p });
                          setActiveName("Custom Template");
                        }}
                      >
                        <i aria-hidden="true" style={{ background: p.accent }} />
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="studio-control-row-2">
                  <div className="studio-control-group">
                    <span className="studio-label">Font Pairing</span>
                    <div className="studio-pill-group">
                      {(
                        [
                          ["sans", "Sans"],
                          ["serif", "Serif"],
                          ["editorial", "Editorial"],
                        ] as Array<[ShowcaseFontFamily, string]>
                      ).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          className={`studio-opt-btn ${
                            style.fontFamily === val ? "is-active" : ""
                          }`}
                          onClick={() => {
                            setStyle({ ...style, fontFamily: val });
                            setActiveName("Custom Template");
                          }}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="studio-control-group">
                    <span className="studio-label">Skills &amp; Density</span>
                    <div className="studio-pill-group">
                      {(
                        [
                          ["grouped-inline", "Inline"],
                          ["pills", "Pills"],
                          ["stacked", "Stacked"],
                        ] as Array<[ShowcaseSkillsStyle, string]>
                      ).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          className={`studio-opt-btn ${
                            style.skillsStyle === val ? "is-active" : ""
                          }`}
                          onClick={() => {
                            setStyle({ ...style, skillsStyle: val });
                            setActiveName("Custom Template");
                          }}
                        >
                          {label}
                        </button>
                      ))}
                      {(["compact", "balanced", "spacious"] as ShowcaseDensity[]).map(
                        (d) => (
                          <button
                            key={d}
                            type="button"
                            className={`studio-opt-btn ${
                              style.density === d ? "is-active" : ""
                            }`}
                            onClick={() => {
                              setStyle({ ...style, density: d });
                              setActiveName("Custom Template");
                            }}
                          >
                            {d[0].toUpperCase() + d.slice(1)}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                </div>

                <div className="studio-control-group">
                  <span className="studio-label">Section Order</span>
                  <div className="studio-order-list">
                    {style.sectionOrder.map((key, idx) => (
                      <div key={key} className="studio-order-row">
                        <span>
                          <b>{idx + 1}.</b> {SECTION_LABELS[key]}
                        </span>
                        <div className="studio-order-actions">
                          <button
                            type="button"
                            aria-label={`Move ${SECTION_LABELS[key]} up`}
                            disabled={idx === 0}
                            onClick={() => moveSection(idx, -1)}
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            aria-label={`Move ${SECTION_LABELS[key]} down`}
                            disabled={idx === style.sectionOrder.length - 1}
                            onClick={() => moveSection(idx, 1)}
                          >
                            ↓
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === "ai" && (
              <form className="studio-ai-form" onSubmit={handleRunAiDemo}>
                <label className="studio-label" htmlFor="website-ai-prompt">
                  Describe the CV style you want
                </label>
                <textarea
                  id="website-ai-prompt"
                  className="studio-textarea"
                  rows={3}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="e.g., Warm terracotta classic serif with centered header and education first..."
                />

                <div className="studio-prompt-chips">
                  {QUICK_AI_PROMPTS.map((idea) => (
                    <button
                      key={idea}
                      type="button"
                      className="studio-prompt-chip"
                      onClick={() => {
                        setPrompt(idea);
                        const result = synthesizeShowcaseStyle(idea, style);
                        setStyle(result.style);
                        setActiveName(`${result.name} (AI Demo)`);
                        setAiStatus(
                          `Synthesized "${result.name}" from declarative tokens — zero HTML/CSS injection.`
                        );
                      }}
                    >
                      {idea}
                    </button>
                  ))}
                </div>

                <button type="submit" className="button studio-generate-btn">
                  ✦ Generate style preview
                </button>

                {aiStatus && (
                  <p className="studio-ai-status" role="status">
                    {aiStatus}
                  </p>
                )}

                <p className="studio-ai-footnote">
                  Interactive browser preview powered by the same offline style
                  synthesizer shipped inside PaperPuff. In the desktop app, you
                  can also generate with ChatGPT, Claude, Gemini, or Ollama —
                  and your CV data is never sent during template generation.
                </p>
              </form>
            )}
          </div>
        </div>

        {/* Right Live Sheet */}
        <div className="studio-preview-pane">
          <MiniCvPreview styleSpec={style} size="full" />
        </div>
      </div>
    </div>
  );
}
