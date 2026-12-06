import type { CSSProperties } from "react";

export type ShowcaseStructure = "single-column" | "two-column-sidebar";
export type ShowcaseSidebarPosition = "left" | "right";
export type ShowcaseHeaderStyle =
  | "left-aligned"
  | "centered"
  | "accent-banner"
  | "split";
export type ShowcaseHeadingStyle =
  | "uppercase-rule"
  | "left-accent-bar"
  | "subtle-fill"
  | "minimal-underline";
export type ShowcaseFontFamily = "sans" | "serif" | "editorial";
export type ShowcaseSkillsStyle = "grouped-inline" | "pills" | "stacked";
export type ShowcaseDensity = "compact" | "balanced" | "spacious";
export type ShowcaseSectionKey =
  | "summary"
  | "experience"
  | "education"
  | "skills"
  | "languages";

export interface ShowcaseTemplateStyle {
  structure: ShowcaseStructure;
  sidebarPosition: ShowcaseSidebarPosition;
  headerStyle: ShowcaseHeaderStyle;
  headingStyle: ShowcaseHeadingStyle;
  fontFamily: ShowcaseFontFamily;
  skillsStyle: ShowcaseSkillsStyle;
  density: ShowcaseDensity;
  accent: string;
  inkPrimary: string;
  inkBody: string;
  inkMuted: string;
  ruleColor: string;
  surfaceTint: string;
  bannerText: string;
  sectionOrder: ShowcaseSectionKey[];
}

export interface ShowcaseTemplatePreset {
  id: string;
  name: string;
  badge: string;
  badgeTone: "builtin" | "new" | "ai";
  description: string;
  prompt?: string;
  style: ShowcaseTemplateStyle;
}

export const DEFAULT_ORDER: ShowcaseSectionKey[] = [
  "summary",
  "experience",
  "education",
  "skills",
  "languages",
];

export const SHOWCASE_PRESETS: ShowcaseTemplatePreset[] = [
  {
    id: "classic-editorial",
    name: "Classic Editorial",
    badge: "Built-in",
    badgeTone: "builtin",
    description:
      "Clean single-column Swiss editorial hierarchy tuned for effortless reading and maximum ATS clarity.",
    style: {
      structure: "single-column",
      sidebarPosition: "left",
      headerStyle: "left-aligned",
      headingStyle: "uppercase-rule",
      fontFamily: "sans",
      skillsStyle: "grouped-inline",
      density: "balanced",
      accent: "#18181B",
      inkPrimary: "#111827",
      inkBody: "#1F2937",
      inkMuted: "#525C6E",
      ruleColor: "#D1D5DB",
      surfaceTint: "#F4F5F7",
      bannerText: "#FFFFFF",
      sectionOrder: [...DEFAULT_ORDER],
    },
  },
  {
    id: "modern-executive",
    name: "Modern Executive",
    badge: "New built-in",
    badgeTone: "new",
    description:
      "Two-column architectural layout with a tinted sidebar for contact, skill pills, and languages paired with editorial serif headings.",
    style: {
      structure: "two-column-sidebar",
      sidebarPosition: "left",
      headerStyle: "left-aligned",
      headingStyle: "left-accent-bar",
      fontFamily: "editorial",
      skillsStyle: "pills",
      density: "balanced",
      accent: "#0F2942",
      inkPrimary: "#0B1B30",
      inkBody: "#1E293B",
      inkMuted: "#475569",
      ruleColor: "#CBD5E1",
      surfaceTint: "#F4F7FB",
      bannerText: "#FFFFFF",
      sectionOrder: [...DEFAULT_ORDER],
    },
  },
  {
    id: "ai-forest-editorial",
    name: "Forest Editorial",
    badge: "AI styled",
    badgeTone: "ai",
    description:
      "Two-column layout with forest green accents, editorial serif headings, subtle tinted sidebar, and compact density.",
    prompt:
      "Two-column forest green editorial serif layout with skill pills and compact spacing",
    style: {
      structure: "two-column-sidebar",
      sidebarPosition: "left",
      headerStyle: "left-aligned",
      headingStyle: "left-accent-bar",
      fontFamily: "editorial",
      skillsStyle: "pills",
      density: "compact",
      accent: "#1B4332",
      inkPrimary: "#111C17",
      inkBody: "#1F2E27",
      inkMuted: "#4A5D54",
      ruleColor: "#C7DDD1",
      surfaceTint: "#F3F8F5",
      bannerText: "#FFFFFF",
      sectionOrder: [...DEFAULT_ORDER],
    },
  },
  {
    id: "ai-teal-banner",
    name: "Nordic Teal Banner",
    badge: "AI styled",
    badgeTone: "ai",
    description:
      "Bold full-width deep teal header banner paired with clean sans typography and right-side skills rail.",
    prompt:
      "Deep teal accent banner header with right sidebar, subtle heading strips, and pills",
    style: {
      structure: "two-column-sidebar",
      sidebarPosition: "right",
      headerStyle: "accent-banner",
      headingStyle: "subtle-fill",
      fontFamily: "sans",
      skillsStyle: "pills",
      density: "balanced",
      accent: "#0F4C5C",
      inkPrimary: "#0F1E24",
      inkBody: "#1F3038",
      inkMuted: "#4C6069",
      ruleColor: "#C8DEE4",
      surfaceTint: "#F2F8FA",
      bannerText: "#FFFFFF",
      sectionOrder: [...DEFAULT_ORDER],
    },
  },
  {
    id: "ai-terracotta-serif",
    name: "Warm Academic Serif",
    badge: "AI styled",
    badgeTone: "ai",
    description:
      "Formal single-column classic serif layout with centered header, warm terracotta accents, and education prioritized.",
    prompt:
      "Warm terracotta classic serif with centered academic header and education first",
    style: {
      structure: "single-column",
      sidebarPosition: "left",
      headerStyle: "centered",
      headingStyle: "minimal-underline",
      fontFamily: "serif",
      skillsStyle: "stacked",
      density: "spacious",
      accent: "#9A3412",
      inkPrimary: "#1F1612",
      inkBody: "#33251E",
      inkMuted: "#645147",
      ruleColor: "#E7D5C8",
      surfaceTint: "#FCF6F2",
      bannerText: "#FFFFFF",
      sectionOrder: ["summary", "education", "experience", "skills", "languages"],
    },
  },
];

export const SHOWCASE_PALETTES = [
  {
    label: "Executive Navy",
    accent: "#0F2942",
    inkPrimary: "#0B1B30",
    inkBody: "#1E293B",
    inkMuted: "#475569",
    ruleColor: "#CBD5E1",
    surfaceTint: "#F4F7FB",
    bannerText: "#FFFFFF",
  },
  {
    label: "Forest Green",
    accent: "#1B4332",
    inkPrimary: "#111C17",
    inkBody: "#1F2E27",
    inkMuted: "#4A5D54",
    ruleColor: "#C7DDD1",
    surfaceTint: "#F3F8F5",
    bannerText: "#FFFFFF",
  },
  {
    label: "Swiss Ink",
    accent: "#18181B",
    inkPrimary: "#111827",
    inkBody: "#1F2937",
    inkMuted: "#525C6E",
    ruleColor: "#D4D4D8",
    surfaceTint: "#F5F5F6",
    bannerText: "#FFFFFF",
  },
  {
    label: "Nordic Teal",
    accent: "#0F4C5C",
    inkPrimary: "#0F1E24",
    inkBody: "#1F3038",
    inkMuted: "#4C6069",
    ruleColor: "#C8DEE4",
    surfaceTint: "#F2F8FA",
    bannerText: "#FFFFFF",
  },
  {
    label: "Burgundy",
    accent: "#6B1D2F",
    inkPrimary: "#1C1316",
    inkBody: "#2C2024",
    inkMuted: "#5E4D53",
    ruleColor: "#E2CDD3",
    surfaceTint: "#FAF4F6",
    bannerText: "#FFFFFF",
  },
  {
    label: "Terracotta",
    accent: "#9A3412",
    inkPrimary: "#1F1612",
    inkBody: "#33251E",
    inkMuted: "#645147",
    ruleColor: "#E7D5C8",
    surfaceTint: "#FCF6F2",
    bannerText: "#FFFFFF",
  },
];

const STRICT_HEX = /^#[0-9a-fA-F]{6}$/;

function safeHex(raw: string, fallback: string): string {
  return STRICT_HEX.test(raw.trim()) ? raw.trim().toUpperCase() : fallback;
}

export function computeWcagContrast(fgHex: string, bgHex: string): number {
  const parse = (h: string): [number, number, number] => {
    const clean = safeHex(h, "#111827");
    return [
      parseInt(clean.slice(1, 3), 16),
      parseInt(clean.slice(3, 5), 16),
      parseInt(clean.slice(5, 7), 16),
    ];
  };
  const lum = (rgb: [number, number, number]) => {
    const lin = (c: number) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
  };
  const l1 = lum(parse(fgHex));
  const l2 = lum(parse(bgHex));
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

export function buildShowcaseCssVars(style: ShowcaseTemplateStyle): CSSProperties {
  const sans =
    'var(--font-sans), -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const serif = 'Georgia, "Iowan Old Style", "Liberation Serif", Times, serif';

  const headingFont = style.fontFamily === "sans" ? sans : serif;
  const bodyFont = style.fontFamily === "serif" ? serif : sans;
  const densityScale =
    style.density === "compact" ? 0.86 : style.density === "spacious" ? 1.15 : 1;

  return {
    "--tp-accent": safeHex(style.accent, "#0F2942"),
    "--tp-ink-primary": safeHex(style.inkPrimary, "#111827"),
    "--tp-ink-body": safeHex(style.inkBody, "#1F2937"),
    "--tp-ink-muted": safeHex(style.inkMuted, "#525C6E"),
    "--tp-rule": safeHex(style.ruleColor, "#CBD5E1"),
    "--tp-tint": safeHex(style.surfaceTint, "#F4F7FB"),
    "--tp-banner-text": safeHex(style.bannerText, "#FFFFFF"),
    "--tp-font-heading": headingFont,
    "--tp-font-body": bodyFont,
    "--tp-density": String(densityScale),
  } as CSSProperties;
}

/**
 * Mirrors Paperpuff's deterministic offline style synthesizer so website visitors can test
 * natural-language style prompts safely in the browser with zero network calls.
 */
export function synthesizeShowcaseStyle(
  prompt: string,
  base: ShowcaseTemplateStyle
): { name: string; style: ShowcaseTemplateStyle } {
  const lower = prompt.toLowerCase();
  const next: ShowcaseTemplateStyle = {
    ...base,
    sectionOrder: [...base.sectionOrder],
  };

  if (
    lower.includes("two-column") ||
    lower.includes("two column") ||
    lower.includes("sidebar")
  ) {
    next.structure = "two-column-sidebar";
  } else if (
    lower.includes("single-column") ||
    lower.includes("single column") ||
    lower.includes("ats")
  ) {
    next.structure = "single-column";
  }

  if (lower.includes("right sidebar") || lower.includes("sidebar right")) {
    next.structure = "two-column-sidebar";
    next.sidebarPosition = "right";
  } else if (lower.includes("left sidebar") || lower.includes("sidebar left")) {
    next.structure = "two-column-sidebar";
    next.sidebarPosition = "left";
  }

  if (lower.includes("banner") || lower.includes("bold header")) {
    next.headerStyle = "accent-banner";
  } else if (lower.includes("center") || lower.includes("academic")) {
    next.headerStyle = "centered";
  } else if (lower.includes("split")) {
    next.headerStyle = "split";
  } else if (lower.includes("left-aligned")) {
    next.headerStyle = "left-aligned";
  }

  if (lower.includes("editorial") || lower.includes("executive")) {
    next.fontFamily = "editorial";
  } else if (lower.includes("serif") || lower.includes("academic") || lower.includes("classic")) {
    next.fontFamily = "serif";
  } else if (lower.includes("sans") || lower.includes("minimal") || lower.includes("tech")) {
    next.fontFamily = "sans";
  }

  if (lower.includes("bar") || lower.includes("modern")) {
    next.headingStyle = "left-accent-bar";
  } else if (lower.includes("fill") || lower.includes("strip") || lower.includes("tinted")) {
    next.headingStyle = "subtle-fill";
  } else if (lower.includes("minimal") || lower.includes("underline")) {
    next.headingStyle = "minimal-underline";
  } else if (lower.includes("rule") || lower.includes("swiss")) {
    next.headingStyle = "uppercase-rule";
  }

  if (lower.includes("pill") || lower.includes("tag") || lower.includes("chip")) {
    next.skillsStyle = "pills";
  } else if (lower.includes("stacked")) {
    next.skillsStyle = "stacked";
  } else if (lower.includes("inline")) {
    next.skillsStyle = "grouped-inline";
  }

  if (lower.includes("compact") || lower.includes("dense") || lower.includes("1-page")) {
    next.density = "compact";
  } else if (lower.includes("spacious") || lower.includes("airy")) {
    next.density = "spacious";
  }

  let paletteName = "Navy";
  const applyPalette = (label: string, idx: number) => {
    paletteName = label;
    const p = SHOWCASE_PALETTES[idx];
    next.accent = p.accent;
    next.inkPrimary = p.inkPrimary;
    next.inkBody = p.inkBody;
    next.inkMuted = p.inkMuted;
    next.ruleColor = p.ruleColor;
    next.surfaceTint = p.surfaceTint;
    next.bannerText = p.bannerText;
  };

  if (lower.includes("green") || lower.includes("forest") || lower.includes("emerald")) {
    applyPalette("Forest", 1);
  } else if (lower.includes("monochrome") || lower.includes("black") || lower.includes("swiss")) {
    applyPalette("Monochrome", 2);
  } else if (lower.includes("teal") || lower.includes("ocean") || lower.includes("cyan")) {
    applyPalette("Teal", 3);
  } else if (lower.includes("burgundy") || lower.includes("wine") || lower.includes("crimson")) {
    applyPalette("Burgundy", 4);
  } else if (lower.includes("terracotta") || lower.includes("warm") || lower.includes("amber")) {
    applyPalette("Terracotta", 5);
  } else if (lower.includes("navy") || lower.includes("blue")) {
    applyPalette("Navy", 0);
  }

  if (lower.includes("education first") || lower.includes("academic")) {
    next.sectionOrder = ["summary", "education", "experience", "skills", "languages"];
  } else if (lower.includes("skills first")) {
    next.sectionOrder = ["summary", "skills", "experience", "education", "languages"];
  }

  const layoutWord =
    next.structure === "two-column-sidebar"
      ? "Sidebar"
      : next.fontFamily === "serif"
        ? "Serif"
        : "Editorial";

  return { name: `${paletteName} ${layoutWord}`, style: next };
}
