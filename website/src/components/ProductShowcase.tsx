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
    title: "Edit every line beside a live A4 or Letter sheet.",
    description:
      "Toggle entries, reorder highlights, and export a text-selectable vector PDF in one click.",
    imageSrc: "/images/showcase-workspace.png",
    imageAlt:
      "PaperPuff desktop app showing the split-pane CV editor on the left and the Classic Editorial live A4 CV preview on the right",
  },
  {
    id: "layouts",
    tabLabel: "Layouts & Templates",
    badge: "Built-in & AI styles",
    title: "Switch layouts, tweak tokens, or style with AI.",
    description:
      "Use Classic Editorial, Modern Executive, or custom templates with exact 1:1 PDF parity.",
    imageSrc: "/images/showcase-layouts.png",
    imageAlt:
      "PaperPuff desktop app CV Templates view showing built-in Classic Editorial and Modern Executive layouts, AI-styled custom templates, and a live two-column A4 CV preview",
    ctaHref: "/templates",
    ctaLabel: "Explore Templates & Studio →",
  },
  {
    id: "import",
    tabLabel: "Prefill from CV",
    badge: "10-second setup",
    title: "Drop an existing PDF or Word CV to start fast.",
    description:
      "Import PDF, DOCX, or text to prefill work history, skills, and custom sections in seconds.",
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
      "Every tailored item stays anchored to your Profile, while missing requirements are flagged separately.",
    imageSrc: "/images/showcase-factcheck.png",
    imageAlt:
      "PaperPuff Fact Check panel showing verified profile sources, matched strengths, and flagged vacancy gaps beside the live CV preview",
    ctaHref: "/features#skill-check-in",
    ctaLabel: "See how honest tailoring works →",
  },
  {
    id: "tracker",
    tabLabel: "Application Tracker",
    badge: "Stay organized",
    title: "Every role, tailored CV, date, and status in one list.",
    description:
      "Filter by stage, log interview notes, and reopen the exact CV version you sent anytime.",
    imageSrc: "/images/showcase-tracker.png",
    imageAlt:
      "PaperPuff Applications view listing tracked roles, companies, dates, and status dropdowns",
    ctaHref: "/applications",
    ctaLabel: "Explore Application Tracker →",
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
          <h2>One calm workspace for your resume &amp; CV.</h2>
          <p>
            Real desktop screenshots - build, style, fact-check, and track
            without clutter.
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
