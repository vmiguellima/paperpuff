use std::collections::HashSet;

use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::domain::cv::DEFAULT_LAYOUT_ID;
use crate::error::{AppError, AppResult};

pub const MODERN_EXECUTIVE_LAYOUT_ID: &str = "modern-executive";
pub const CUSTOM_TEMPLATE_ID_PREFIX: &str = "custom-";

pub const MAX_CUSTOM_TEMPLATES: usize = 50;
pub const MAX_TEMPLATE_NAME_LEN: usize = 60;
pub const MAX_TEMPLATE_DESC_LEN: usize = 240;
pub const MAX_STYLE_PROMPT_LEN: usize = 1000;

/// High-level page column structure for a CV template.
#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum TemplateStructure {
    #[default]
    SingleColumn,
    TwoColumnSidebar,
}

/// Which side the sidebar occupies when `structure == TwoColumnSidebar`.
#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum SidebarPosition {
    #[default]
    Left,
    Right,
}

/// Header visual treatment at the top of the CV.
#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum HeaderStyle {
    #[default]
    LeftAligned,
    Centered,
    AccentBanner,
    Split,
}

/// Visual treatment for section headings (Profile, Experience, Education, Skills, Languages).
#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum SectionHeadingStyle {
    #[default]
    UppercaseRule,
    LeftAccentBar,
    SubtleFill,
    MinimalUnderline,
}

/// Bundled print-safe font pairing (backed by embedded Liberation Sans & Liberation Serif TTFs).
#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum FontFamilyChoice {
    #[default]
    Sans,
    Serif,
    Editorial,
}

/// Overall whitespace density preset.
#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum DensityPreset {
    Compact,
    #[default]
    Balanced,
    Spacious,
}

/// Presentation style for the Skills section.
#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum SkillsDisplayStyle {
    #[default]
    GroupedInline,
    Pills,
    Stacked,
}

/// Bullet glyph used for experience and education highlights.
#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum BulletMarkerStyle {
    #[default]
    Disc,
    Dash,
    Square,
}

impl BulletMarkerStyle {
    pub fn glyph(self) -> &'static str {
        match self {
            BulletMarkerStyle::Disc => "•",
            BulletMarkerStyle::Dash => "–",
            BulletMarkerStyle::Square => "▪",
        }
    }
}

/// Horizontal text alignment for CV body paragraphs (profile summary, highlights, and prose lines).
#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum ParagraphAlignment {
    #[default]
    Left,
    Center,
    Right,
    Justify,
}

/// Canonical CV content sections that can be reordered safely without adding arbitrary blocks.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Hash)]
#[serde(rename_all = "kebab-case")]
pub enum CvSectionKey {
    Summary,
    Experience,
    CustomSections,
    Education,
    Skills,
    Languages,
}

pub const DEFAULT_SECTION_ORDER: [CvSectionKey; 6] = [
    CvSectionKey::Summary,
    CvSectionKey::Experience,
    CvSectionKey::CustomSections,
    CvSectionKey::Education,
    CvSectionKey::Skills,
    CvSectionKey::Languages,
];

/// Strictly validated `#RRGGBB` color palette for a CV template.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct TemplatePalette {
    pub accent: String,
    pub ink_primary: String,
    pub ink_body: String,
    pub ink_muted: String,
    pub rule_color: String,
    pub surface_tint: String,
    #[serde(default = "default_banner_text")]
    pub banner_text: String,
}

fn default_banner_text() -> String {
    "#FFFFFF".to_string()
}

impl Default for TemplatePalette {
    fn default() -> Self {
        Self {
            accent: "#0F2942".to_string(),
            ink_primary: "#111827".to_string(),
            ink_body: "#1F2937".to_string(),
            ink_muted: "#525C6E".to_string(),
            rule_color: "#D1D5DB".to_string(),
            surface_tint: "#F4F6FA".to_string(),
            banner_text: "#FFFFFF".to_string(),
        }
    }
}

/// Strictly bounded typographic scale for preview and PDF rendering.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct TemplateTypography {
    #[serde(default)]
    pub font_family: FontFamilyChoice,
    #[serde(default = "default_name_size_pt")]
    pub name_size_pt: f32,
    #[serde(default = "default_body_size_pt")]
    pub body_size_pt: f32,
    #[serde(default = "default_line_height")]
    pub line_height: f32,
    #[serde(default)]
    pub paragraph_alignment: ParagraphAlignment,
}

fn default_name_size_pt() -> f32 {
    19.0
}

fn default_body_size_pt() -> f32 {
    9.3
}

fn default_line_height() -> f32 {
    1.45
}

impl Default for TemplateTypography {
    fn default() -> Self {
        Self {
            font_family: FontFamilyChoice::Sans,
            name_size_pt: default_name_size_pt(),
            body_size_pt: default_body_size_pt(),
            line_height: default_line_height(),
            paragraph_alignment: ParagraphAlignment::Left,
        }
    }
}

/// Strictly bounded page margin and section cadence tokens.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct TemplateSpacing {
    #[serde(default)]
    pub density: DensityPreset,
    #[serde(default = "default_page_margin_mm")]
    pub page_margin_mm: f32,
    #[serde(default = "default_section_gap_mm")]
    pub section_gap_mm: f32,
}

fn default_page_margin_mm() -> f32 {
    17.0
}

fn default_section_gap_mm() -> f32 {
    5.0
}

impl Default for TemplateSpacing {
    fn default() -> Self {
        Self {
            density: DensityPreset::Balanced,
            page_margin_mm: default_page_margin_mm(),
            section_gap_mm: default_section_gap_mm(),
        }
    }
}

/// Declarative, injection-free visual specification shared between the React preview
/// and the native Rust `printpdf` engine.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct CvTemplateStyle {
    #[serde(default)]
    pub structure: TemplateStructure,
    #[serde(default)]
    pub sidebar_position: SidebarPosition,
    #[serde(default)]
    pub header_style: HeaderStyle,
    #[serde(default)]
    pub section_heading_style: SectionHeadingStyle,
    #[serde(default)]
    pub skills_style: SkillsDisplayStyle,
    #[serde(default)]
    pub bullet_style: BulletMarkerStyle,
    #[serde(default)]
    pub palette: TemplatePalette,
    #[serde(default)]
    pub typography: TemplateTypography,
    #[serde(default)]
    pub spacing: TemplateSpacing,
    #[serde(default = "default_section_order")]
    pub section_order: Vec<CvSectionKey>,
}

fn default_section_order() -> Vec<CvSectionKey> {
    DEFAULT_SECTION_ORDER.to_vec()
}

impl Default for CvTemplateStyle {
    fn default() -> Self {
        Self {
            structure: TemplateStructure::SingleColumn,
            sidebar_position: SidebarPosition::Left,
            header_style: HeaderStyle::LeftAligned,
            section_heading_style: SectionHeadingStyle::UppercaseRule,
            skills_style: SkillsDisplayStyle::GroupedInline,
            bullet_style: BulletMarkerStyle::Disc,
            palette: TemplatePalette::default(),
            typography: TemplateTypography::default(),
            spacing: TemplateSpacing::default(),
            section_order: default_section_order(),
        }
    }
}

/// Saved user-created or AI-generated CV template persisted locally in SQLite.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct CustomCvTemplate {
    pub id: String,
    pub name: String,
    pub description: String,
    pub style: CvTemplateStyle,
    #[serde(default)]
    pub created_with_ai: bool,
    #[serde(default)]
    pub ai_prompt_summary: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

/// Input payload from the frontend when creating or updating a custom CV template.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct CustomCvTemplateInput {
    pub id: Option<String>,
    pub name: String,
    #[serde(default)]
    pub description: String,
    pub style: CvTemplateStyle,
    #[serde(default)]
    pub created_with_ai: bool,
    #[serde(default)]
    pub ai_prompt_summary: Option<String>,
}

/// Result returned by AI template generation before the user chooses to save it.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct GeneratedTemplatePreview {
    pub template: CustomCvTemplate,
    pub provider_used: String,
    pub adjustments: Vec<String>,
}

/// Returns true if `layout_id` belongs to an immutable built-in template.
pub fn is_builtin_layout_id(layout_id: &str) -> bool {
    matches!(layout_id, DEFAULT_LAYOUT_ID | MODERN_EXECUTIVE_LAYOUT_ID)
}

/// Curated style definition for the built-in Classic Editorial layout (used when duplicating as a base).
pub fn classic_editorial_style() -> CvTemplateStyle {
    CvTemplateStyle {
        structure: TemplateStructure::SingleColumn,
        sidebar_position: SidebarPosition::Left,
        header_style: HeaderStyle::LeftAligned,
        section_heading_style: SectionHeadingStyle::UppercaseRule,
        skills_style: SkillsDisplayStyle::GroupedInline,
        bullet_style: BulletMarkerStyle::Disc,
        palette: TemplatePalette {
            accent: "#18181B".to_string(),
            ink_primary: "#111827".to_string(),
            ink_body: "#1F2937".to_string(),
            ink_muted: "#525C6E".to_string(),
            rule_color: "#D1D5DB".to_string(),
            surface_tint: "#F4F5F7".to_string(),
            banner_text: "#FFFFFF".to_string(),
        },
        typography: TemplateTypography {
            font_family: FontFamilyChoice::Sans,
            name_size_pt: 18.5,
            body_size_pt: 9.3,
            line_height: 1.45,
            paragraph_alignment: ParagraphAlignment::Left,
        },
        spacing: TemplateSpacing {
            density: DensityPreset::Balanced,
            page_margin_mm: 18.0,
            section_gap_mm: 5.0,
        },
        section_order: DEFAULT_SECTION_ORDER.to_vec(),
    }
}

/// Curated style definition for the built-in Modern Executive two-column template.
pub fn modern_executive_style() -> CvTemplateStyle {
    CvTemplateStyle {
        structure: TemplateStructure::TwoColumnSidebar,
        sidebar_position: SidebarPosition::Left,
        header_style: HeaderStyle::LeftAligned,
        section_heading_style: SectionHeadingStyle::LeftAccentBar,
        skills_style: SkillsDisplayStyle::Pills,
        bullet_style: BulletMarkerStyle::Dash,
        palette: TemplatePalette {
            accent: "#0F2942".to_string(),
            ink_primary: "#0B1B30".to_string(),
            ink_body: "#1E293B".to_string(),
            ink_muted: "#475569".to_string(),
            rule_color: "#CBD5E1".to_string(),
            surface_tint: "#F4F7FB".to_string(),
            banner_text: "#FFFFFF".to_string(),
        },
        typography: TemplateTypography {
            font_family: FontFamilyChoice::Editorial,
            name_size_pt: 20.0,
            body_size_pt: 9.2,
            line_height: 1.44,
            paragraph_alignment: ParagraphAlignment::Left,
        },
        spacing: TemplateSpacing {
            density: DensityPreset::Balanced,
            page_margin_mm: 15.0,
            section_gap_mm: 5.2,
        },
        section_order: DEFAULT_SECTION_ORDER.to_vec(),
    }
}

/// Generates a new collision-proof custom template ID under the `custom-` namespace.
pub fn new_custom_template_id() -> String {
    format!("{CUSTOM_TEMPLATE_ID_PREFIX}{}", Uuid::new_v4())
}

/// Strictly validates a custom template ID to prevent namespace collisions or injection.
pub fn validate_custom_template_id(id: &str) -> AppResult<()> {
    let trimmed = id.trim();
    if is_builtin_layout_id(trimmed) {
        return Err(AppError::Validation(format!(
            "Built-in template '{trimmed}' cannot be modified or deleted."
        )));
    }
    if !trimmed.starts_with(CUSTOM_TEMPLATE_ID_PREFIX) {
        return Err(AppError::Validation(
            "Custom template IDs must start with 'custom-'.".into(),
        ));
    }
    if trimmed.len() < 10 || trimmed.len() > 64 {
        return Err(AppError::Validation(
            "Custom template ID length is out of bounds.".into(),
        ));
    }
    if !trimmed
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || c == '-')
    {
        return Err(AppError::Validation(
            "Custom template ID contains invalid characters.".into(),
        ));
    }
    Ok(())
}

/// Strips control characters and Unicode bidirectional override characters, collapses whitespace,
/// and enforces a hard character limit.
pub fn sanitize_plain_text(raw: &str, max_chars: usize) -> String {
    let filtered: String = raw
        .chars()
        .map(|c| {
            if c.is_control() || is_bidi_control(c) {
                ' '
            } else {
                c
            }
        })
        .collect();

    let collapsed = filtered.split_whitespace().collect::<Vec<_>>().join(" ");
    collapsed.chars().take(max_chars).collect()
}

fn is_bidi_control(c: char) -> bool {
    matches!(
        c,
        '\u{202A}'..='\u{202E}' | '\u{2066}'..='\u{2069}' | '\u{200E}' | '\u{200F}' | '\u{061C}'
    )
}

/// Parses strictly formatted `#RRGGBB` (or `#RGB`) hex colors into `(r, g, b)` bytes.
/// Rejects arbitrary CSS expressions, functions, or non-hex characters.
pub fn parse_hex_rgb(raw: &str) -> Option<(u8, u8, u8)> {
    let s = raw.trim();
    let hex = s.strip_prefix('#')?;
    match hex.len() {
        6 => {
            let r = u8::from_str_radix(&hex[0..2], 16).ok()?;
            let g = u8::from_str_radix(&hex[2..4], 16).ok()?;
            let b = u8::from_str_radix(&hex[4..6], 16).ok()?;
            Some((r, g, b))
        }
        3 => {
            let r = u8::from_str_radix(&hex[0..1], 16).ok()?;
            let g = u8::from_str_radix(&hex[1..2], 16).ok()?;
            let b = u8::from_str_radix(&hex[2..3], 16).ok()?;
            Some((r * 17, g * 17, b * 17))
        }
        _ => None,
    }
}

pub fn format_hex_rgb((r, g, b): (u8, u8, u8)) -> String {
    format!("#{r:02X}{g:02X}{b:02X}")
}

pub fn hex_to_rgb_f32(hex: &str, fallback: (f32, f32, f32)) -> (f32, f32, f32) {
    match parse_hex_rgb(hex) {
        Some((r, g, b)) => (r as f32 / 255.0, g as f32 / 255.0, b as f32 / 255.0),
        None => fallback,
    }
}

/// W3C WCAG 2.1 relative luminance in `[0.0, 1.0]`.
pub fn relative_luminance((r, g, b): (u8, u8, u8)) -> f32 {
    fn linearize(channel: u8) -> f32 {
        let s = channel as f32 / 255.0;
        if s <= 0.03928 {
            s / 12.92
        } else {
            ((s + 0.055) / 1.055).powf(2.4)
        }
    }
    0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b)
}

/// W3C WCAG 2.1 contrast ratio in `[1.0, 21.0]`.
pub fn contrast_ratio(fg: (u8, u8, u8), bg: (u8, u8, u8)) -> f32 {
    let l1 = relative_luminance(fg);
    let l2 = relative_luminance(bg);
    let (lighter, darker) = if l1 >= l2 { (l1, l2) } else { (l2, l1) };
    (lighter + 0.05) / (darker + 0.05)
}

fn sanitize_hex_with_fallback(
    raw: &str,
    fallback: &str,
    field_label: &str,
    adjustments: &mut Vec<String>,
) -> String {
    match parse_hex_rgb(raw) {
        Some(rgb) => format_hex_rgb(rgb),
        None => {
            adjustments.push(format!(
                "Replaced invalid {field_label} color with print-safe default {fallback}."
            ));
            fallback.to_string()
        }
    }
}

fn clamp_finite(
    value: f32,
    min: f32,
    max: f32,
    fallback: f32,
    field_label: &str,
    adjustments: &mut Vec<String>,
) -> f32 {
    if !value.is_finite() {
        adjustments.push(format!(
            "Reset non-finite {field_label} to default {fallback}."
        ));
        return fallback;
    }
    let clamped = value.clamp(min, max);
    if (clamped - value).abs() > 0.01 {
        adjustments.push(format!(
            "Adjusted {field_label} from {value:.2} to printable range ({min}–{max})."
        ));
    }
    (clamped * 100.0).round() / 100.0
}

/// Validates, clamps, and WCAG-contrast-checks a `CvTemplateStyle`, returning a guaranteed
/// safe, printable style plus human-readable adjustment notes for transparency.
pub fn sanitize_template_style(input: &CvTemplateStyle) -> (CvTemplateStyle, Vec<String>) {
    let mut adjustments = Vec::new();
    let defaults = TemplatePalette::default();
    let white = (255u8, 255u8, 255u8);

    // 1. Validate hex syntax strictly.
    let mut accent = sanitize_hex_with_fallback(
        &input.palette.accent,
        &defaults.accent,
        "accent",
        &mut adjustments,
    );
    let mut ink_primary = sanitize_hex_with_fallback(
        &input.palette.ink_primary,
        &defaults.ink_primary,
        "primary ink",
        &mut adjustments,
    );
    let mut ink_body = sanitize_hex_with_fallback(
        &input.palette.ink_body,
        &defaults.ink_body,
        "body ink",
        &mut adjustments,
    );
    let mut ink_muted = sanitize_hex_with_fallback(
        &input.palette.ink_muted,
        &defaults.ink_muted,
        "muted ink",
        &mut adjustments,
    );
    let rule_color = sanitize_hex_with_fallback(
        &input.palette.rule_color,
        &defaults.rule_color,
        "divider rule",
        &mut adjustments,
    );
    let mut surface_tint = sanitize_hex_with_fallback(
        &input.palette.surface_tint,
        &defaults.surface_tint,
        "surface tint",
        &mut adjustments,
    );

    // 2. Enforce print-safe light surface tint (luminance >= 0.80 so sidebar/fills stay clean & readable).
    if let Some(tint_rgb) = parse_hex_rgb(&surface_tint) {
        if relative_luminance(tint_rgb) < 0.80 {
            surface_tint = defaults.surface_tint.clone();
            adjustments.push(
                "Lightened surface tint to keep sidebar and pill backgrounds print-legible."
                    .to_string(),
            );
        }
    }
    let tint_rgb = parse_hex_rgb(&surface_tint).unwrap_or((244, 246, 250));

    // 3. Enforce WCAG AA contrast (>= 4.5:1) for primary and body text on white paper and tinted surfaces.
    if let Some(rgb) = parse_hex_rgb(&ink_primary) {
        if contrast_ratio(rgb, white) < 4.5 || contrast_ratio(rgb, tint_rgb) < 4.5 {
            ink_primary = defaults.ink_primary.clone();
            adjustments.push(
                "Darkened primary ink to meet WCAG AA 4.5:1 contrast on white and tinted surfaces."
                    .to_string(),
            );
        }
    }
    if let Some(rgb) = parse_hex_rgb(&ink_body) {
        if contrast_ratio(rgb, white) < 4.5 || contrast_ratio(rgb, tint_rgb) < 4.5 {
            ink_body = defaults.ink_body.clone();
            adjustments.push(
                "Darkened body ink to meet WCAG AA 4.5:1 readability contrast.".to_string(),
            );
        }
    }
    if let Some(rgb) = parse_hex_rgb(&ink_muted) {
        if contrast_ratio(rgb, white) < 3.2 || contrast_ratio(rgb, tint_rgb) < 3.0 {
            ink_muted = defaults.ink_muted.clone();
            adjustments.push(
                "Adjusted muted ink to maintain readable metadata contrast.".to_string(),
            );
        }
    }
    // Keep accent visible against white paper (>= 2.6:1 for borders/bars/headings).
    if let Some(rgb) = parse_hex_rgb(&accent) {
        if contrast_ratio(rgb, white) < 2.6 {
            accent = defaults.accent.clone();
            adjustments.push(
                "Deepened accent color so borders, bars, and headings remain visible in print."
                    .to_string(),
            );
        }
    }

    // 4. Automatically guarantee high-contrast text on AccentBanner header backgrounds.
    let accent_rgb = parse_hex_rgb(&accent).unwrap_or((15, 41, 66));
    let dark_candidate = (17u8, 24u8, 39u8);
    let requested_banner = parse_hex_rgb(&input.palette.banner_text);
    let banner_text = match requested_banner {
        Some(rgb) if contrast_ratio(rgb, accent_rgb) >= 4.5 => format_hex_rgb(rgb),
        _ => {
            if contrast_ratio(white, accent_rgb) >= contrast_ratio(dark_candidate, accent_rgb) {
                "#FFFFFF".to_string()
            } else {
                "#111827".to_string()
            }
        }
    };

    // 5. Clamp numeric typography & spacing bounds.
    let name_size_pt = clamp_finite(
        input.typography.name_size_pt,
        16.0,
        24.0,
        default_name_size_pt(),
        "name font size",
        &mut adjustments,
    );
    let body_size_pt = clamp_finite(
        input.typography.body_size_pt,
        8.5,
        10.8,
        default_body_size_pt(),
        "body font size",
        &mut adjustments,
    );
    let line_height = clamp_finite(
        input.typography.line_height,
        1.28,
        1.62,
        default_line_height(),
        "line height",
        &mut adjustments,
    );
    let page_margin_mm = clamp_finite(
        input.spacing.page_margin_mm,
        12.0,
        24.0,
        default_page_margin_mm(),
        "page margin",
        &mut adjustments,
    );
    let section_gap_mm = clamp_finite(
        input.spacing.section_gap_mm,
        3.5,
        8.5,
        default_section_gap_mm(),
        "section spacing",
        &mut adjustments,
    );

    // 6. Normalize section_order to a complete, deduplicated permutation of all 6 CV sections.
    let mut seen = HashSet::new();
    let mut normalized_order = Vec::with_capacity(DEFAULT_SECTION_ORDER.len());
    for key in &input.section_order {
        if seen.insert(*key) {
            normalized_order.push(*key);
        }
    }
    for key in DEFAULT_SECTION_ORDER {
        if seen.insert(key) {
            normalized_order.push(key);
        }
    }

    let sanitized = CvTemplateStyle {
        structure: input.structure,
        sidebar_position: input.sidebar_position,
        header_style: input.header_style,
        section_heading_style: input.section_heading_style,
        skills_style: input.skills_style,
        bullet_style: input.bullet_style,
        palette: TemplatePalette {
            accent,
            ink_primary,
            ink_body,
            ink_muted,
            rule_color,
            surface_tint,
            banner_text,
        },
        typography: TemplateTypography {
            font_family: input.typography.font_family,
            name_size_pt,
            body_size_pt,
            line_height,
            paragraph_alignment: input.typography.paragraph_alignment,
        },
        spacing: TemplateSpacing {
            density: input.spacing.density,
            page_margin_mm,
            section_gap_mm,
        },
        section_order: normalized_order,
    };

    (sanitized, adjustments)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_css_injection_and_low_contrast_colors() {
        let mut style = CvTemplateStyle::default();
        style.palette.accent = "red; background-image: url(https://evil.example/x)".into();
        style.palette.ink_primary = "#F8F8F8".into(); // white-on-white unreadable
        style.palette.surface_tint = "#111111".into(); // too dark for tinted surface
        style.typography.name_size_pt = 999.0;
        style.spacing.page_margin_mm = -50.0;
        style.section_order = vec![CvSectionKey::Skills, CvSectionKey::Skills];

        let (clean, adjustments) = sanitize_template_style(&style);

        assert!(parse_hex_rgb(&clean.palette.accent).is_some());
        assert!(contrast_ratio(parse_hex_rgb(&clean.palette.ink_primary).unwrap(), (255, 255, 255)) >= 4.5);
        assert!(relative_luminance(parse_hex_rgb(&clean.palette.surface_tint).unwrap()) >= 0.80);
        assert_eq!(clean.typography.name_size_pt, 24.0);
        assert_eq!(clean.spacing.page_margin_mm, 12.0);
        assert_eq!(clean.section_order.len(), 6);
        assert_eq!(clean.section_order[0], CvSectionKey::Skills);
        assert!(!adjustments.is_empty());
    }

    #[test]
    fn paragraph_alignment_defaults_for_legacy_json_and_roundtrips_all_variants() {
        // Legacy saved typography without paragraphAlignment must deserialize cleanly to Left.
        let legacy_json = r#"{
            "fontFamily": "editorial",
            "nameSizePt": 20.0,
            "bodySizePt": 9.2,
            "lineHeight": 1.44
        }"#;
        let legacy: TemplateTypography = serde_json::from_str(legacy_json).unwrap();
        assert_eq!(legacy.paragraph_alignment, ParagraphAlignment::Left);

        for (variant, expected) in [
            (ParagraphAlignment::Left, "\"left\""),
            (ParagraphAlignment::Center, "\"center\""),
            (ParagraphAlignment::Right, "\"right\""),
            (ParagraphAlignment::Justify, "\"justify\""),
        ] {
            let serialized = serde_json::to_string(&variant).unwrap();
            assert_eq!(serialized, expected);
            let parsed: ParagraphAlignment = serde_json::from_str(&serialized).unwrap();
            assert_eq!(parsed, variant);
        }
    }

    #[test]
    fn enforces_custom_template_id_namespace_and_rejects_builtins() {
        assert!(validate_custom_template_id(DEFAULT_LAYOUT_ID).is_err());
        assert!(validate_custom_template_id(MODERN_EXECUTIVE_LAYOUT_ID).is_err());
        assert!(validate_custom_template_id("../etc/passwd").is_err());
        assert!(validate_custom_template_id("custom-bad_char!").is_err());
        assert!(validate_custom_template_id(&new_custom_template_id()).is_ok());
    }

    #[test]
    fn strips_control_and_bidi_override_characters_from_names() {
        let dirty = "Executive\u{202E}Template\n<script>\x00";
        let clean = sanitize_plain_text(dirty, MAX_TEMPLATE_NAME_LEN);
        assert!(!clean.contains('\u{202E}'));
        assert!(!clean.contains('\n'));
        assert!(!clean.contains('\0'));
        assert_eq!(clean, "Executive Template <script>");
    }
}
