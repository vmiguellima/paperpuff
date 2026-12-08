import {
  IconArrowDown,
  IconArrowUp,
} from "../../components/Icons";
import { Select } from "../../components/Select";
import {
  computeContrastRatio,
  CURATED_PALETTES,
  normalizeSectionOrder,
  resolveSafeBannerText,
  sanitizeParagraphAlignment,
} from "../../layouts/templateStyleTokens";
import type {
  BulletMarkerStyle,
  CvSectionKey,
  CvTemplateStyle,
  DensityPreset,
  FontFamilyChoice,
  HeaderStyle,
  ParagraphAlignment,
  SectionHeadingStyle,
  SidebarPosition,
  SkillsDisplayStyle,
  TemplatePalette,
  TemplateStructure,
} from "../../types/domain";
import { ParagraphAlignmentPicker } from "./ParagraphAlignmentPicker";

interface TemplateStyleEditorProps {
  name: string;
  description: string;
  style: CvTemplateStyle;
  onNameChange: (name: string) => void;
  onDescriptionChange: (description: string) => void;
  onStyleChange: (next: CvTemplateStyle) => void;
}

const STRUCTURE_OPTIONS = [
  {
    value: "single-column",
    label: "Single Column",
    description: "Classic full-width vertical flow (maximum ATS compatibility)",
  },
  {
    value: "two-column-sidebar",
    label: "Two-Column Sidebar",
    description: "Structured sidebar for contact, skills & languages",
  },
];

const SIDEBAR_POS_OPTIONS = [
  { value: "left", label: "Left sidebar" },
  { value: "right", label: "Right sidebar" },
];

const HEADER_OPTIONS = [
  { value: "left-aligned", label: "Left-Aligned", description: "Clean editorial top header" },
  { value: "centered", label: "Centered", description: "Formal symmetrical header" },
  {
    value: "accent-banner",
    label: "Accent Banner",
    description: "Full-width tinted brand header band",
  },
  { value: "split", label: "Split", description: "Name on left, stacked contact on right" },
];

const HEADING_STYLE_OPTIONS = [
  { value: "uppercase-rule", label: "Uppercase + Rule" },
  { value: "left-accent-bar", label: "Left Accent Bar" },
  { value: "subtle-fill", label: "Subtle Tinted Strip" },
  { value: "minimal-underline", label: "Minimal Accent Underline" },
];

const FONT_OPTIONS = [
  { value: "sans", label: "Clean Sans", description: "Liberation Sans / Inter throughout" },
  { value: "serif", label: "Classic Serif", description: "Liberation Serif / Georgia throughout" },
  {
    value: "editorial",
    label: "Editorial Pairing",
    description: "Serif headings paired with crisp Sans body",
  },
];

const DENSITY_OPTIONS = [
  { value: "compact", label: "Compact" },
  { value: "balanced", label: "Balanced" },
  { value: "spacious", label: "Spacious" },
];

const SKILLS_OPTIONS = [
  { value: "grouped-inline", label: "Grouped Inline" },
  { value: "pills", label: "Skill Pills / Tags" },
  { value: "stacked", label: "Stacked Categories" },
];

const BULLET_OPTIONS = [
  { value: "disc", label: "Disc (•)" },
  { value: "dash", label: "Dash (–)" },
  { value: "square", label: "Square (▪)" },
];

const SECTION_LABELS: Record<CvSectionKey, string> = {
  summary: "Profile Summary",
  experience: "Work Experience",
  "custom-sections": "Custom Sections",
  education: "Education",
  skills: "Skills",
  languages: "Languages",
};

export function TemplateStyleEditor({
  name,
  description,
  style,
  onNameChange,
  onDescriptionChange,
  onStyleChange,
}: TemplateStyleEditorProps) {
  const orderedSections = normalizeSectionOrder(style.sectionOrder);
  const bodyContrast = computeContrastRatio(style.palette.inkBody, "#FFFFFF");
  const primaryContrast = computeContrastRatio(style.palette.inkPrimary, "#FFFFFF");
  const contrastOk = bodyContrast >= 4.5 && primaryContrast >= 4.5;

  const updatePalette = (patch: Partial<TemplatePalette>) => {
    const nextPalette = { ...style.palette, ...patch };
    if (patch.accent) {
      nextPalette.bannerText = resolveSafeBannerText(patch.accent);
    }
    onStyleChange({ ...style, palette: nextPalette });
  };

  const moveSection = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= orderedSections.length) return;
    const next = [...orderedSections];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onStyleChange({ ...style, sectionOrder: next });
  };

  return (
    <div className="section-stack">
      {/* Identity */}
      <section className="section-stack" style={{ gap: 10 }}>
        <h2 style={{ fontSize: 13.5, fontWeight: 650 }}>Template Details</h2>
        <div className="field">
          <label htmlFor="template-name-input">Template name</label>
          <input
            id="template-name-input"
            className="input"
            maxLength={60}
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder="e.g., Forest Editorial"
          />
        </div>
        <div className="field">
          <label htmlFor="template-desc-input">Short description</label>
          <input
            id="template-desc-input"
            className="input"
            maxLength={240}
            value={description}
            onChange={(e) => onDescriptionChange(e.target.value)}
            placeholder="e.g., Warm serif headings with compact spacing for senior roles"
          />
        </div>
      </section>

      <hr className="divider" />

      {/* Layout Structure */}
      <section className="section-stack" style={{ gap: 10 }}>
        <h2 style={{ fontSize: 13.5, fontWeight: 650 }}>Layout &amp; Header</h2>
        <div className="form-grid-2">
          <div className="field">
            <label htmlFor="tpl-structure">Page structure</label>
            <Select
              id="tpl-structure"
              value={style.structure}
              onValueChange={(v) =>
                onStyleChange({ ...style, structure: v as TemplateStructure })
              }
              options={STRUCTURE_OPTIONS}
            />
          </div>

          {style.structure === "two-column-sidebar" ? (
            <div className="field">
              <label htmlFor="tpl-sidebar-pos">Sidebar side</label>
              <Select
                id="tpl-sidebar-pos"
                value={style.sidebarPosition}
                onValueChange={(v) =>
                  onStyleChange({ ...style, sidebarPosition: v as SidebarPosition })
                }
                options={SIDEBAR_POS_OPTIONS}
              />
            </div>
          ) : (
            <div className="field">
              <label htmlFor="tpl-header-style">Header style</label>
              <Select
                id="tpl-header-style"
                value={style.headerStyle}
                onValueChange={(v) =>
                  onStyleChange({ ...style, headerStyle: v as HeaderStyle })
                }
                options={HEADER_OPTIONS}
              />
            </div>
          )}
        </div>

        <div className="form-grid-2">
          {style.structure === "two-column-sidebar" && (
            <div className="field">
              <label htmlFor="tpl-header-style">Header style</label>
              <Select
                id="tpl-header-style"
                value={style.headerStyle}
                onValueChange={(v) =>
                  onStyleChange({ ...style, headerStyle: v as HeaderStyle })
                }
                options={HEADER_OPTIONS}
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="tpl-heading-style">Section headings</label>
            <Select
              id="tpl-heading-style"
              value={style.sectionHeadingStyle}
              onValueChange={(v) =>
                onStyleChange({
                  ...style,
                  sectionHeadingStyle: v as SectionHeadingStyle,
                })
              }
              options={HEADING_STYLE_OPTIONS}
            />
          </div>
        </div>
      </section>

      <hr className="divider" />

      {/* Color Palette */}
      <section className="section-stack" style={{ gap: 10 }}>
        <div className="row-between">
          <h2 style={{ fontSize: 13.5, fontWeight: 650 }}>Color Palette</h2>
          <span
            className={`template-badge ${
              contrastOk ? "template-badge-default" : "template-badge-warn"
            }`}
          >
            {contrastOk
              ? `WCAG AA (${bodyContrast.toFixed(1)}:1)`
              : "Low contrast - auto-corrected on save"}
          </span>
        </div>

        <div className="template-palette-presets">
          {CURATED_PALETTES.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`template-palette-btn ${
                style.palette.accent.toUpperCase() ===
                preset.palette.accent.toUpperCase()
                  ? "active"
                  : ""
              }`}
              onClick={() => updatePalette(preset.palette)}
            >
              <span
                className="template-swatch-dot"
                style={{ background: preset.palette.accent }}
                aria-hidden="true"
              />
              <span>{preset.label}</span>
            </button>
          ))}
        </div>

        <div className="template-color-grid">
          {(
            [
              ["accent", "Accent"],
              ["inkPrimary", "Primary ink"],
              ["inkBody", "Body ink"],
              ["inkMuted", "Muted metadata"],
              ["ruleColor", "Divider rule"],
              ["surfaceTint", "Surface tint"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="template-color-field">
              <span>{label}</span>
              <div className="template-color-input-wrap">
                <input
                  type="color"
                  aria-label={label}
                  value={
                    /^#[0-9a-fA-F]{6}$/.test(style.palette[key])
                      ? style.palette[key]
                      : "#0F2942"
                  }
                  onChange={(e) =>
                    updatePalette({ [key]: e.target.value.toUpperCase() })
                  }
                />
                <code>{style.palette[key]}</code>
              </div>
            </label>
          ))}
        </div>
      </section>

      <hr className="divider" />

      {/* Typography & Spacing */}
      <section className="section-stack" style={{ gap: 10 }}>
        <h2 style={{ fontSize: 13.5, fontWeight: 650 }}>Typography &amp; Spacing</h2>
        <div className="form-grid-2">
          <div className="field">
            <label htmlFor="tpl-font-family">Font pairing</label>
            <Select
              id="tpl-font-family"
              value={style.typography.fontFamily}
              onValueChange={(v) =>
                onStyleChange({
                  ...style,
                  typography: {
                    ...style.typography,
                    fontFamily: v as FontFamilyChoice,
                  },
                })
              }
              options={FONT_OPTIONS}
            />
          </div>

          <div className="field">
            <label htmlFor="tpl-density">Whitespace density</label>
            <Select
              id="tpl-density"
              value={style.spacing.density}
              onValueChange={(v) =>
                onStyleChange({
                  ...style,
                  spacing: { ...style.spacing, density: v as DensityPreset },
                })
              }
              options={DENSITY_OPTIONS}
            />
          </div>
        </div>

        <ParagraphAlignmentPicker
          id="tpl-paragraph-alignment"
          value={sanitizeParagraphAlignment(style.typography.paragraphAlignment)}
          onChange={(paragraphAlignment: ParagraphAlignment) =>
            onStyleChange({
              ...style,
              typography: {
                ...style.typography,
                paragraphAlignment,
              },
            })
          }
        />

        <div className="form-grid-2">
          <div className="field">
            <label htmlFor="tpl-skills-style">Skills presentation</label>
            <Select
              id="tpl-skills-style"
              value={style.skillsStyle}
              onValueChange={(v) =>
                onStyleChange({ ...style, skillsStyle: v as SkillsDisplayStyle })
              }
              options={SKILLS_OPTIONS}
            />
          </div>

          <div className="field">
            <label htmlFor="tpl-bullet-style">Bullet marker</label>
            <Select
              id="tpl-bullet-style"
              value={style.bulletStyle}
              onValueChange={(v) =>
                onStyleChange({ ...style, bulletStyle: v as BulletMarkerStyle })
              }
              options={BULLET_OPTIONS}
            />
          </div>
        </div>

        <div className="template-range-grid">
          <label className="template-range-field">
            <div className="row-between">
              <span>Name size</span>
              <code>{style.typography.nameSizePt.toFixed(1)} pt</code>
            </div>
            <input
              type="range"
              min={16}
              max={24}
              step={0.5}
              value={style.typography.nameSizePt}
              onChange={(e) =>
                onStyleChange({
                  ...style,
                  typography: {
                    ...style.typography,
                    nameSizePt: Number(e.target.value),
                  },
                })
              }
            />
          </label>

          <label className="template-range-field">
            <div className="row-between">
              <span>Body size</span>
              <code>{style.typography.bodySizePt.toFixed(1)} pt</code>
            </div>
            <input
              type="range"
              min={8.5}
              max={10.8}
              step={0.1}
              value={style.typography.bodySizePt}
              onChange={(e) =>
                onStyleChange({
                  ...style,
                  typography: {
                    ...style.typography,
                    bodySizePt: Number(e.target.value),
                  },
                })
              }
            />
          </label>

          <label className="template-range-field">
            <div className="row-between">
              <span>Line height</span>
              <code>{style.typography.lineHeight.toFixed(2)}</code>
            </div>
            <input
              type="range"
              min={1.28}
              max={1.62}
              step={0.02}
              value={style.typography.lineHeight}
              onChange={(e) =>
                onStyleChange({
                  ...style,
                  typography: {
                    ...style.typography,
                    lineHeight: Number(e.target.value),
                  },
                })
              }
            />
          </label>

          <label className="template-range-field">
            <div className="row-between">
              <span>Page margins</span>
              <code>{style.spacing.pageMarginMm.toFixed(0)} mm</code>
            </div>
            <input
              type="range"
              min={12}
              max={24}
              step={1}
              value={style.spacing.pageMarginMm}
              onChange={(e) =>
                onStyleChange({
                  ...style,
                  spacing: {
                    ...style.spacing,
                    pageMarginMm: Number(e.target.value),
                  },
                })
              }
            />
          </label>
        </div>
      </section>

      <hr className="divider" />

      {/* Section Ordering */}
      <section className="section-stack" style={{ gap: 8 }}>
        <div>
          <h2 style={{ fontSize: 13.5, fontWeight: 650 }}>Section Order</h2>
          <p className="text-muted" style={{ fontSize: 12 }}>
            Control the reading order of your CV sections. In two-column mode, Skills and
            Languages automatically group into the sidebar.
          </p>
        </div>

        <div className="template-section-order-list">
          {orderedSections.map((key, idx) => (
            <div key={key} className="template-section-order-row">
              <span>
                <strong style={{ marginRight: 8, color: "var(--text-muted)" }}>
                  {idx + 1}.
                </strong>
                {SECTION_LABELS[key]}
              </span>
              <div className="row-inline" style={{ gap: 4 }}>
                <button
                  type="button"
                  className="btn btn-icon btn-sm"
                  aria-label={`Move ${SECTION_LABELS[key]} up`}
                  disabled={idx === 0}
                  onClick={() => moveSection(idx, -1)}
                >
                  <IconArrowUp size={13} />
                </button>
                <button
                  type="button"
                  className="btn btn-icon btn-sm"
                  aria-label={`Move ${SECTION_LABELS[key]} down`}
                  disabled={idx === orderedSections.length - 1}
                  onClick={() => moveSection(idx, 1)}
                >
                  <IconArrowDown size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
