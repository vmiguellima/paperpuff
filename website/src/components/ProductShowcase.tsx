"use client";

import Link from "next/link";
import { useState } from "react";

interface ProductScreen {
  id: string;
  tabLabel: string;
  badge: string;
  title: string;
  description: string;
  imageSrc: string;
  imageAlt: string;
  ctaHref?: string;
  ctaLabel?: string;
}

const PRODUCT_SCREENS: ProductScreen[] = [
  {
    id: "workspace",
    tabLabel: "CV Editor & Live Preview",
    badge: "General & tailored CVs",
    title: "Build and edit every line beside a live A4 or Letter sheet.",
    description:
      "Curate a General CV directly from your Profile or refine a tailored version — toggle entries and custom sections, reorder highlights, and export a crisp, text-selectable vector PDF.",
    imageSrc: "/images/showcase-workspace.png",
    imageAlt:
      "PaperPuff desktop app showing the split-pane CV editor on the left and the Classic Editorial live A4 CV preview on the right",
  },
  {
    id: "layouts",
    tabLabel: "Layouts & Templates",
    badge: "Built-in & AI styles",
    title: "Switch layouts, customize tokens, or style with AI.",
    description:
      "Start with Classic Editorial or two-column Modern Executive, adjust colors, fonts, paragraph alignment, and spacing visually, or prompt AI to generate a print-safe template with exact PDF parity.",
    imageSrc: "/images/showcase-layouts.png",
    imageAlt:
      "PaperPuff desktop app CV Templates view showing built-in Classic Editorial and Modern Executive layouts, AI-styled custom templates, and a live two-column A4 CV preview",
    ctaHref: "/templates",
    ctaLabel: "Explore CV Templates & Studio →",
  },
  {
    id: "import",
    tabLabel: "Prefill from CV",
    badge: "10-second setup",
    title: "Drop your existing PDF or Word CV — skip retyping.",
    description:
      "Upload a PDF, DOCX, TXT, or Markdown file, or paste your resume text to prefill work history, skills, and custom sections. Review every field before saving.",
    imageSrc: "/images/showcase-import.png",
    imageAlt:
      "PaperPuff prefill profile modal with drag-and-drop PDF and DOCX upload zone",
  },
  {
    id: "factcheck",
    tabLabel: "Fact Check",
    badge: "Zero CV fiction",
    title: "Verified facts on your CV. Honest gaps on the side.",
    description:
      "When tailoring for a job, every item stays anchored to your real Profile. Missing job requirements are flagged separately for interview prep — never invented.",
    imageSrc: "/images/showcase-factcheck.png",
    imageAlt:
      "PaperPuff Fact Check panel showing verified profile sources, matched strengths, and flagged vacancy gaps beside the live CV preview",
  },
  {
    id: "tracker",
    tabLabel: "Application Tracker",
    badge: "Stay organized",
    title: "Every role, tailored CV, date, and status in one list.",
    description:
      "Search by company or role, filter by stage, update status inline, and reopen the exact CV version you submitted anytime.",
    imageSrc: "/images/showcase-tracker.png",
    imageAlt:
      "PaperPuff Applications view listing tracked roles, companies, dates, and status dropdowns",
    ctaHref: "/applications",
    ctaLabel: "Explore Track Applications →",
  },
];

export function ProductShowcase() {
  const [activeId, setActiveId] = useState<string>(PRODUCT_SCREENS[0].id);
  const current =
    PRODUCT_SCREENS.find((s) => s.id === activeId) ?? PRODUCT_SCREENS[0];

  return (
    <section className="showcase-section" id="showcase">
      <div className="wrap">
        <div className="section-heading">
          <span className="section-pill">Inside the desktop app</span>
          <h2>One calm workspace for building &amp; tailoring your CV.</h2>
          <p>
            Real screenshots of PaperPuff in action — no noisy dashboards, no
            paywalled PDF exports, just clean tools that get you to a better CV
            faster.
          </p>
        </div>

        <div
          className="showcase-tabs"
          role="tablist"
          aria-label="PaperPuff product screens"
        >
          {PRODUCT_SCREENS.map((screen) => (
            <button
              key={screen.id}
              type="button"
              role="tab"
              aria-selected={screen.id === current.id}
              className="showcase-tab"
              onClick={() => setActiveId(screen.id)}
            >
              {screen.tabLabel}
            </button>
          ))}
        </div>

        <div className="showcase-frame">
          <div className="showcase-chrome" aria-hidden="true">
            <div className="showcase-dots">
              <i />
              <i />
              <i />
            </div>
            <span className="showcase-chrome-title">
              PaperPuff - {current.tabLabel}
            </span>
          </div>

          <div className="showcase-viewport">
            <img
              key={current.id}
              src={current.imageSrc}
              alt={current.imageAlt}
              className="showcase-img"
              width={1280}
              height={820}
            />
          </div>

          <div className="showcase-caption">
            <span className="showcase-caption-badge">{current.badge}</span>
            <div className="showcase-caption-copy">
              <h3>{current.title}</h3>
              <p>{current.description}</p>
              {current.ctaHref && current.ctaLabel && (
                <Link className="showcase-caption-link" href={current.ctaHref}>
                  {current.ctaLabel}
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
