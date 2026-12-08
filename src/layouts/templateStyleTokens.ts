import type { CSSProperties } from "react";
import type {
  CvSectionKey,
  CvTemplateStyle,
  FontFamilyChoice,
  ParagraphAlignment,
  TemplatePalette,
} from "../types/domain";

export const DEFAULT_SECTION_ORDER: CvSectionKey[] = [
  "summary",
  "experience",
  "custom-sections",
  "education",
  "skills",
  "languages",
];

export const CLASSIC_EDITORIAL_STYLE: CvTemplateStyle = {
  structure: "single-column",
  sidebarPosition: "left",
  headerStyle: "left-aligned",
  sectionHeadingStyle: "uppercase-rule",
  skillsStyle: "grouped-inline",
  bulletStyle: "disc",
  palette: {
    accent: "#18181B",
    inkPrimary: "#111827",
    inkBody: "#1F2937",
    inkMuted: "#525C6E",
    ruleColor: "#D1D5DB",
    surfaceTint: "#F4F5F7",
    bannerText: "#FFFFFF",
  },
  typography: {
    fontFamily: "sans",
    nameSizePt: 18.5,
    bodySizePt: 9.3,
    lineHeight: 1.45,
    paragraphAlignment: "left",
  },
  spacing: {
    density: "balanced",
    pageMarginMm: 18,
    sectionGapMm: 5,
  },
  sectionOrder: [...DEFAULT_SECTION_ORDER],
};

export const MODERN_EXECUTIVE_STYLE: CvTemplateStyle = {
  structure: "two-column-sidebar",
  sidebarPosition: "left",
  headerStyle: "left-aligned",
  sectionHeadingStyle: "left-accent-bar",
  skillsStyle: "pills",
  bulletStyle: "dash",
  palette: {
    accent: "#0F2942",
    inkPrimary: "#0B1B30",
    inkBody: "#1E293B",
    inkMuted: "#475569",
    ruleColor: "#CBD5E1",
    surfaceTint: "#F4F7FB",
    bannerText: "#FFFFFF",
  },
  typography: {
    fontFamily: "editorial",
    nameSizePt: 20,
    bodySizePt: 9.2,
    lineHeight: 1.44,
    paragraphAlignment: "left",
  },
  spacing: {
    density: "balanced",
    pageMarginMm: 15,
    sectionGapMm: 5.2,
  },
  sectionOrder: [...DEFAULT_SECTION_ORDER],
};

export interface CuratedPalettePreset {
  id: string;
  label: string;
  palette: TemplatePalette;
}

export const CURATED_PALETTES: CuratedPalettePreset[] = [
  {
    id: "navy",
    label: "Executive Navy",
    palette: {
      accent: "#0F2942",
      inkPrimary: "#0B1B30",
      inkBody: "#1E293B",
      inkMuted: "#475569",
      ruleColor: "#CBD5E1",
      surfaceTint: "#F4F7FB",
      bannerText: "#FFFFFF",
    },
  },
  {
    id: "forest",
    label: "Forest Editorial",
    palette: {
      accent: "#1B4332",
      inkPrimary: "#111C17",
      inkBody: "#1F2E27",
      inkMuted: "#4A5D54",
      ruleColor: "#C7DDD1",
      surfaceTint: "#F3F8F5",
      bannerText: "#FFFFFF",
    },
  },
  {
    id: "monochrome",
    label: "Swiss Monochrome",
    palette: {
      accent: "#18181B",
      inkPrimary: "#111827",
      inkBody: "#1F2937",
      inkMuted: "#525C6E",
      ruleColor: "#D4D4D8",
      surfaceTint: "#F5F5F6",
      bannerText: "#FFFFFF",
    },
  },
  {
    id: "burgundy",
    label: "Classic Burgundy",
    palette: {
      accent: "#6B1D2F",
      inkPrimary: "#1C1316",
      inkBody: "#2C2024",
      inkMuted: "#5E4D53",
      ruleColor: "#E2CDD3",
      surfaceTint: "#FAF4F6",
      bannerText: "#FFFFFF",
    },
  },
  {
    id: "teal",
    label: "Nordic Teal",
    palette: {
      accent: "#0F4C5C",
      inkPrimary: "#0F1E24",
      inkBody: "#1F3038",
      inkMuted: "#4C6069",
      ruleColor: "#C8DEE4",
      surfaceTint: "#F2F8FA",
      bannerText: "#FFFFFF",
    },
  },
  {
    id: "terracotta",
    label: "Warm Terracotta",
    palette: {
      accent: "#9A3412",
      inkPrimary: "#1F1612",
      inkBody: "#33251E",
      inkMuted: "#645147",
      ruleColor: "#E7D5C8",
      surfaceTint: "#FCF6F2",
      bannerText: "#FFFFFF",
    },
  },
];

const STRICT_HEX_RE = /^#[0-9a-fA-F]{6}$/;

/**
 * Defense-in-depth hex color guard on the client side mirroring the Rust domain validator.
 * Rejects any non-#RRGGBB CSS expression before applying to React inline CSS custom properties.
 */
export function sanitizeHexColor(raw: string, fallback: string): string {
  const trimmed = (raw ?? "").trim();
  if (STRICT_HEX_RE.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  return fallback;
}

export function parseHexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim();
  if (!STRICT_HEX_RE.test(clean)) return null;
  return [
    parseInt(clean.slice(1, 3), 16),
    parseInt(clean.slice(3, 5), 16),
    parseInt(clean.slice(5, 7), 16),
  ];
}

function channelLuminance(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function computeContrastRatio(fgHex: string, bgHex: string): number {
  const fg = parseHexToRgb(fgHex);
  const bg = parseHexToRgb(bgHex);
  if (!fg || !bg) return 1;
  const l1 =
    0.2126 * channelLuminance(fg[0]) +
    0.7152 * channelLuminance(fg[1]) +
    0.0722 * channelLuminance(fg[2]);
  const l2 =
    0.2126 * channelLuminance(bg[0]) +
    0.7152 * channelLuminance(bg[1]) +
    0.0722 * channelLuminance(bg[2]);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function resolveSafeBannerText(accentHex: string): string {
  const whiteContrast = computeContrastRatio("#FFFFFF", accentHex);
  const darkContrast = computeContrastRatio("#111827", accentHex);
  return whiteContrast >= darkContrast ? "#FFFFFF" : "#111827";
}

function clamp(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function resolveFontStacks(fontFamily: FontFamilyChoice): {
  heading: string;
  body: string;
} {
  const sans =
    '-apple-system, BlinkMacSystemFont, "Inter", "Liberation Sans", "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
  const serif =
    '"Liberation Serif", Georgia, "Iowan Old Style", "Times New Roman", Times, serif';

  switch (fontFamily) {
    case "serif":
      return { heading: serif, body: serif };
    case "editorial":
      return { heading: serif, body: sans };
    case "sans":
    default:
      return { heading: sans, body: sans };
  }
}

export function normalizeSectionOrder(order: CvSectionKey[]): CvSectionKey[] {
  const seen = new Set<CvSectionKey>();
  const out: CvSectionKey[] = [];
  for (const key of order) {
    if (DEFAULT_SECTION_ORDER.includes(key) && !seen.has(key)) {
      seen.add(key);
      out.push(key);
    }
  }
  for (const key of DEFAULT_SECTION_ORDER) {
    if (!seen.has(key)) {
      seen.add(key);
      out.push(key);
    }
  }
  return out;
}

export function sanitizeParagraphAlignment(raw: unknown): ParagraphAlignment {
  if (raw === "left" || raw === "center" || raw === "right" || raw === "justify") {
    return raw;
  }
  return "left";
}

/**
 * Converts a declarative `CvTemplateStyle` into strictly bounded React CSS custom properties.
 * Zero raw CSS strings, zero script injection surface.
 */
export function buildSafeTemplateCssVars(style: CvTemplateStyle): CSSProperties {
  const accent = sanitizeHexColor(style.palette.accent, "#0F2942");
  const inkPrimary = sanitizeHexColor(style.palette.inkPrimary, "#111827");
  const inkBody = sanitizeHexColor(style.palette.inkBody, "#1F2937");
  const inkMuted = sanitizeHexColor(style.palette.inkMuted, "#525C6E");
  const ruleColor = sanitizeHexColor(style.palette.ruleColor, "#D1D5DB");
  const surfaceTint = sanitizeHexColor(style.palette.surfaceTint, "#F4F6FA");
  const bannerText = sanitizeHexColor(
    style.palette.bannerText,
    resolveSafeBannerText(accent)
  );

  const fonts = resolveFontStacks(style.typography.fontFamily);
  const paragraphAlign = sanitizeParagraphAlignment(style.typography.paragraphAlignment);
  const densityScale =
    style.spacing.density === "compact"
      ? 0.86
      : style.spacing.density === "spacious"
        ? 1.15
        : 1.0;

  // Convert PDF pt sizing to crisp CSS px at 96/72 ratio (~1.333x) so screen preview matches PDF scale.
  const namePx = clamp(style.typography.nameSizePt, 16, 24, 19) * 1.32;
  const bodyPx = clamp(style.typography.bodySizePt, 8.5, 10.8, 9.3) * 1.32;
  const lineHeight = clamp(style.typography.lineHeight, 1.28, 1.62, 1.45);
  const pageMarginMm = clamp(style.spacing.pageMarginMm, 12, 24, 17);
  const sectionGapPx = clamp(style.spacing.sectionGapMm, 3.5, 8.5, 5) * 3.4 * densityScale;

  return {
    "--ct-accent": accent,
    "--ct-ink-primary": inkPrimary,
    "--ct-ink-body": inkBody,
    "--ct-ink-muted": inkMuted,
    "--ct-rule": ruleColor,
    "--ct-tint": surfaceTint,
    "--ct-banner-text": bannerText,
    "--ct-font-heading": fonts.heading,
    "--ct-font-body": fonts.body,
    "--ct-name-size": `${namePx.toFixed(1)}px`,
    "--ct-body-size": `${bodyPx.toFixed(1)}px`,
    "--ct-line-height": `${lineHeight.toFixed(2)}`,
    "--ct-paragraph-align": paragraphAlign,
    "--ct-margin-mm": `${pageMarginMm.toFixed(1)}mm`,
    "--ct-section-gap": `${sectionGapPx.toFixed(1)}px`,
    "--ct-density": `${densityScale}`,
  } as CSSProperties;
}

export function cloneTemplateStyle(style: CvTemplateStyle): CvTemplateStyle {
  return {
    ...style,
    palette: { ...style.palette },
    typography: {
      ...style.typography,
      paragraphAlignment: sanitizeParagraphAlignment(style.typography.paragraphAlignment),
    },
    spacing: { ...style.spacing },
    sectionOrder: [...style.sectionOrder],
  };
}
