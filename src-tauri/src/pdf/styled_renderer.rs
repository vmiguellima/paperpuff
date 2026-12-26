use crate::domain::cv::{
    CvDocument, CvLabels, TailoredCustomSection, TailoredEducation, TailoredExperience,
    TailoredLanguage, TailoredSkill,
};
use crate::domain::settings::PageSize;
use crate::domain::template::{
    hex_to_rgb_f32, sanitize_template_style, CvSectionKey, CvTemplateStyle, DensityPreset,
    FontFamilyChoice, HeaderStyle, ParagraphAlignment, SectionHeadingStyle, SidebarPosition,
    SkillsDisplayStyle, TemplateStructure,
};
use crate::error::AppResult;
use crate::pdf::canvas::{PageBackdropChrome, StyledPdfCanvas};
use crate::pdf::fonts::{FontStyle, PdfFontFamily};

const MM_PER_PT: f32 = 25.4 / 72.0;

struct ResolvedPalette {
    accent: (f32, f32, f32),
    ink_primary: (f32, f32, f32),
    ink_body: (f32, f32, f32),
    ink_muted: (f32, f32, f32),
    rule_color: (f32, f32, f32),
    surface_tint: (f32, f32, f32),
    banner_text: (f32, f32, f32),
}

impl ResolvedPalette {
    fn from_style(style: &CvTemplateStyle) -> Self {
        Self {
            accent: hex_to_rgb_f32(&style.palette.accent, (0.06, 0.16, 0.26)),
            ink_primary: hex_to_rgb_f32(&style.palette.ink_primary, (0.07, 0.09, 0.15)),
            ink_body: hex_to_rgb_f32(&style.palette.ink_body, (0.12, 0.16, 0.22)),
            ink_muted: hex_to_rgb_f32(&style.palette.ink_muted, (0.32, 0.36, 0.43)),
            rule_color: hex_to_rgb_f32(&style.palette.rule_color, (0.82, 0.84, 0.87)),
            surface_tint: hex_to_rgb_f32(&style.palette.surface_tint, (0.96, 0.97, 0.98)),
            banner_text: hex_to_rgb_f32(&style.palette.banner_text, (1.0, 1.0, 1.0)),
        }
    }
}

struct ColumnCursor {
    page_idx: usize,
    cursor_y: f32,
    x_mm: f32,
    width_mm: f32,
    top_y_mm: f32,
    bottom_y_mm: f32,
}

impl ColumnCursor {
    fn ensure_space(&mut self, canvas: &mut StyledPdfCanvas, needed_mm: f32) {
        if self.cursor_y - needed_mm < self.bottom_y_mm {
            self.page_idx += 1;
            canvas.ensure_page(self.page_idx);
            self.cursor_y = self.top_y_mm;
        }
    }
}

struct RenderContext<'a> {
    style: &'a CvTemplateStyle,
    labels: CvLabels,
    palette: ResolvedPalette,
    heading_font: PdfFontFamily,
    body_font: PdfFontFamily,
    density_scale: f32,
    body_pt: f32,
    body_lh_mm: f32,
}

impl<'a> RenderContext<'a> {
    fn new(style: &'a CvTemplateStyle, labels: CvLabels) -> Self {
        let (heading_font, body_font) = match style.typography.font_family {
            FontFamilyChoice::Sans => (PdfFontFamily::Sans, PdfFontFamily::Sans),
            FontFamilyChoice::Serif => (PdfFontFamily::Serif, PdfFontFamily::Serif),
            FontFamilyChoice::Editorial => (PdfFontFamily::Serif, PdfFontFamily::Sans),
        };
        let density_scale = match style.spacing.density {
            DensityPreset::Compact => 0.86,
            DensityPreset::Balanced => 1.0,
            DensityPreset::Spacious => 1.15,
        };
        let body_pt = style.typography.body_size_pt;
        let body_lh_mm = (body_pt * MM_PER_PT * style.typography.line_height).max(3.6);

        Self {
            style,
            labels,
            palette: ResolvedPalette::from_style(style),
            heading_font,
            body_font,
            density_scale,
            body_pt,
            body_lh_mm,
        }
    }

    fn section_gap_mm(&self) -> f32 {
        self.style.spacing.section_gap_mm * self.density_scale
    }
}

/// Renders a `CvDocument` into PDF bytes using any declarative `CvTemplateStyle`.
/// Always sanitizes the style before rendering as defense-in-depth.
pub fn render_styled_cv_pdf(
    raw_style: &CvTemplateStyle,
    cv: &CvDocument,
    page_size: PageSize,
) -> AppResult<Vec<u8>> {
    let (style, _) = sanitize_template_style(raw_style);
    let ctx = RenderContext::new(&style, cv.resolved_labels());

    let doc_title = if cv.contact.full_name.trim().is_empty() {
        "Curriculum Vitae".to_string()
    } else {
        format!("{} - CV", cv.contact.full_name.trim())
    };

    let (page_w, page_h) = match page_size {
        PageSize::A4 => (210.0_f32, 297.0_f32),
        PageSize::Letter => (215.9_f32, 279.4_f32),
    };
    let margin = style.spacing.page_margin_mm;
    let margin_bottom = (margin - 2.0).max(11.0);

    // Prepare optional sidebar backdrop chrome for two-column templates.
    let sidebar_band_w = (page_w * 0.33).clamp(62.0, 74.0);
    let backdrop = if style.structure == TemplateStructure::TwoColumnSidebar {
        match style.sidebar_position {
            SidebarPosition::Left => Some(PageBackdropChrome {
                sidebar_x_mm: 0.0,
                sidebar_w_mm: sidebar_band_w,
                sidebar_fill_rgb: ctx.palette.surface_tint,
                divider_x_mm: sidebar_band_w,
                divider_rgb: ctx.palette.rule_color,
            }),
            SidebarPosition::Right => Some(PageBackdropChrome {
                sidebar_x_mm: page_w - sidebar_band_w,
                sidebar_w_mm: sidebar_band_w,
                sidebar_fill_rgb: ctx.palette.surface_tint,
                divider_x_mm: page_w - sidebar_band_w,
                divider_rgb: ctx.palette.rule_color,
            }),
        }
    } else {
        None
    };

    let mut canvas = StyledPdfCanvas::new(&doc_title, page_size, backdrop)?;

    match style.structure {
        TemplateStructure::SingleColumn => {
            let mut col = ColumnCursor {
                page_idx: 0,
                cursor_y: page_h - margin,
                x_mm: margin,
                width_mm: page_w - (margin * 2.0),
                top_y_mm: page_h - margin,
                bottom_y_mm: margin_bottom,
            };

            draw_full_header(&mut canvas, &ctx, cv, &mut col, margin, true);

            for section in &style.section_order {
                draw_section(&mut canvas, &ctx, cv, &mut col, *section, false);
            }
        }
        TemplateStructure::TwoColumnSidebar => {
            let full_width_header = matches!(
                style.header_style,
                HeaderStyle::AccentBanner | HeaderStyle::Centered
            );

            let start_y_page_0 = if full_width_header {
                let mut header_col = ColumnCursor {
                    page_idx: 0,
                    cursor_y: page_h - margin,
                    x_mm: margin,
                    width_mm: page_w - (margin * 2.0),
                    top_y_mm: page_h - margin,
                    bottom_y_mm: margin_bottom,
                };
                draw_full_header(&mut canvas, &ctx, cv, &mut header_col, margin, true);
                header_col.cursor_y - 2.0
            } else {
                page_h - margin
            };

            let sidebar_pad = (margin * 0.72).clamp(9.0, 14.0);
            let main_gutter = 8.5;

            let (sidebar_x, sidebar_w, main_x, main_w) = match style.sidebar_position {
                SidebarPosition::Left => (
                    sidebar_pad,
                    sidebar_band_w - (sidebar_pad * 2.0),
                    sidebar_band_w + main_gutter,
                    page_w - sidebar_band_w - main_gutter - margin,
                ),
                SidebarPosition::Right => (
                    page_w - sidebar_band_w + sidebar_pad,
                    sidebar_band_w - (sidebar_pad * 2.0),
                    margin,
                    page_w - sidebar_band_w - main_gutter - margin,
                ),
            };

            let mut sidebar_col = ColumnCursor {
                page_idx: 0,
                cursor_y: start_y_page_0,
                x_mm: sidebar_x,
                width_mm: sidebar_w,
                top_y_mm: page_h - margin,
                bottom_y_mm: margin_bottom,
            };

            let mut main_col = ColumnCursor {
                page_idx: 0,
                cursor_y: start_y_page_0,
                x_mm: main_x,
                width_mm: main_w,
                top_y_mm: page_h - margin,
                bottom_y_mm: margin_bottom,
            };

            // When header is not full-width, put Name + Role in the main column and Contact in the sidebar.
            if !full_width_header {
                draw_main_column_header(&mut canvas, &ctx, cv, &mut main_col);
                draw_sidebar_contact(&mut canvas, &ctx, cv, &mut sidebar_col);
            }

            // Partition ordered sections cleanly: Skills & Languages in sidebar; Summary, Experience, CustomSections, Education in main.
            for section in &style.section_order {
                match section {
                    CvSectionKey::Skills | CvSectionKey::Languages => {
                        draw_section(&mut canvas, &ctx, cv, &mut sidebar_col, *section, true);
                    }
                    CvSectionKey::Summary
                    | CvSectionKey::Experience
                    | CvSectionKey::CustomSections
                    | CvSectionKey::Education => {
                        draw_section(&mut canvas, &ctx, cv, &mut main_col, *section, false);
                    }
                }
            }
        }
    }

    canvas.finish()
}

fn collect_contact_parts(cv: &CvDocument) -> Vec<&str> {
    [
        cv.contact.location.trim(),
        cv.contact.email.trim(),
        cv.contact.phone.trim(),
        cv.contact.website.trim(),
        cv.contact.linkedin.trim(),
        cv.contact.github.trim(),
    ]
    .into_iter()
    .filter(|s| !s.is_empty())
    .collect()
}

fn display_name(cv: &CvDocument) -> &str {
    let trimmed = cv.contact.full_name.trim();
    if trimmed.is_empty() {
        "Your Name"
    } else {
        trimmed
    }
}

fn display_headline(cv: &CvDocument) -> &str {
    if !cv.target_role.trim().is_empty() {
        cv.target_role.trim()
    } else {
        cv.contact.headline.trim()
    }
}

fn draw_full_header(
    canvas: &mut StyledPdfCanvas,
    ctx: &RenderContext<'_>,
    cv: &CvDocument,
    col: &mut ColumnCursor,
    margin: f32,
    include_contact: bool,
) {
    let name = display_name(cv);
    let headline = display_headline(cv);
    let contacts = if include_contact {
        collect_contact_parts(cv)
    } else {
        Vec::new()
    };

    let name_pt = ctx.style.typography.name_size_pt;
    let name_lh = (name_pt * MM_PER_PT * 1.18).max(6.4);
    let headline_pt = (ctx.body_pt + 1.1).min(12.0);
    let headline_lh = (headline_pt * MM_PER_PT * 1.32).max(4.4);
    let contact_pt = (ctx.body_pt - 0.8).max(7.8);
    let contact_lh = (contact_pt * MM_PER_PT * 1.35).max(3.8);

    match ctx.style.header_style {
        HeaderStyle::AccentBanner => {
            let inner_w = canvas.page_w - margin * 2.0;
            let name_lines =
                canvas
                    .metrics
                    .wrap_lines_for(name, name_pt, ctx.heading_font, FontStyle::Bold, inner_w);
            let headline_lines = if headline.is_empty() {
                Vec::new()
            } else {
                canvas.metrics.wrap_lines_for(
                    headline,
                    headline_pt,
                    ctx.body_font,
                    FontStyle::Regular,
                    inner_w,
                )
            };
            let contact_line = contacts.join("  ·  ");
            let contact_lines = if contact_line.is_empty() {
                Vec::new()
            } else {
                canvas.metrics.wrap_lines_for(
                    &contact_line,
                    contact_pt,
                    ctx.body_font,
                    FontStyle::Regular,
                    inner_w,
                )
            };

            let pad_v = 7.0 * ctx.density_scale;
            let content_h = (name_lines.len() as f32 * name_lh)
                + (headline_lines.len() as f32 * headline_lh)
                + if headline_lines.is_empty() { 0.0 } else { 1.0 }
                + (contact_lines.len() as f32 * contact_lh)
                + if contact_lines.is_empty() { 0.0 } else { 1.4 };
            let banner_h = content_h + pad_v * 2.0;
            let banner_bottom = canvas.page_h - banner_h;

            canvas.draw_filled_rect(
                0,
                0.0,
                banner_bottom,
                canvas.page_w,
                banner_h,
                ctx.palette.accent,
            );

            let mut y = canvas.page_h - pad_v - (name_pt * MM_PER_PT * 0.85);
            for line in &name_lines {
                canvas.draw_text(
                    0,
                    line,
                    margin,
                    y,
                    name_pt,
                    ctx.heading_font,
                    FontStyle::Bold,
                    ctx.palette.banner_text,
                );
                y -= name_lh;
            }
            if !headline_lines.is_empty() {
                y -= 0.6;
                for line in &headline_lines {
                    canvas.draw_text(
                        0,
                        line,
                        margin,
                        y,
                        headline_pt,
                        ctx.body_font,
                        FontStyle::Regular,
                        ctx.palette.banner_text,
                    );
                    y -= headline_lh;
                }
            }
            if !contact_lines.is_empty() {
                y -= 1.0;
                for line in &contact_lines {
                    canvas.draw_text(
                        0,
                        line,
                        margin,
                        y,
                        contact_pt,
                        ctx.body_font,
                        FontStyle::Regular,
                        ctx.palette.banner_text,
                    );
                    y -= contact_lh;
                }
            }

            col.cursor_y = banner_bottom - (5.5 * ctx.density_scale);
        }
        HeaderStyle::Centered => {
            // Paint crisp white header band across top when two-column backdrop is present.
            if ctx.style.structure == TemplateStructure::TwoColumnSidebar {
                let est_h = 28.0 + (name_lh * 1.4);
                canvas.draw_filled_rect(
                    0,
                    0.0,
                    canvas.page_h - est_h,
                    canvas.page_w,
                    est_h,
                    (1.0, 1.0, 1.0),
                );
            }

            draw_centered_wrapped(
                canvas,
                col,
                name,
                name_pt,
                name_lh,
                ctx.heading_font,
                FontStyle::Bold,
                ctx.palette.ink_primary,
            );
            if !headline.is_empty() {
                draw_centered_wrapped(
                    canvas,
                    col,
                    headline,
                    headline_pt,
                    headline_lh,
                    ctx.body_font,
                    FontStyle::Regular,
                    ctx.palette.accent,
                );
                col.cursor_y -= 0.8;
            }
            if !contacts.is_empty() {
                let contact_line = contacts.join("  ·  ");
                draw_centered_wrapped(
                    canvas,
                    col,
                    &contact_line,
                    contact_pt,
                    contact_lh,
                    ctx.body_font,
                    FontStyle::Regular,
                    ctx.palette.ink_muted,
                );
            }
            col.cursor_y -= 1.4;
            canvas.draw_line(
                col.page_idx,
                col.x_mm,
                col.cursor_y,
                col.x_mm + col.width_mm,
                col.cursor_y,
                1.1,
                ctx.palette.accent,
            );
            col.cursor_y -= 3.6 * ctx.density_scale;
        }
        HeaderStyle::Split => {
            let start_y = col.cursor_y;
            let left_w = (col.width_mm * 0.62).max(70.0);
            let right_w = (col.width_mm - left_w - 6.0).max(40.0);

            let name_lines =
                canvas
                    .metrics
                    .wrap_lines_for(name, name_pt, ctx.heading_font, FontStyle::Bold, left_w);
            let mut left_y = start_y;
            for line in &name_lines {
                canvas.draw_text(
                    col.page_idx,
                    line,
                    col.x_mm,
                    left_y,
                    name_pt,
                    ctx.heading_font,
                    FontStyle::Bold,
                    ctx.palette.ink_primary,
                );
                left_y -= name_lh;
            }
            if !headline.is_empty() {
                let hl_lines = canvas.metrics.wrap_lines_for(
                    headline,
                    headline_pt,
                    ctx.body_font,
                    FontStyle::Regular,
                    left_w,
                );
                for line in &hl_lines {
                    canvas.draw_text(
                        col.page_idx,
                        line,
                        col.x_mm,
                        left_y,
                        headline_pt,
                        ctx.body_font,
                        FontStyle::Regular,
                        ctx.palette.accent,
                    );
                    left_y -= headline_lh;
                }
            }

            let mut right_y = start_y;
            for item in &contacts {
                let lines = canvas.metrics.wrap_lines_for(
                    item,
                    contact_pt,
                    ctx.body_font,
                    FontStyle::Regular,
                    right_w,
                );
                for line in &lines {
                    let w = canvas.metrics.measure_width_mm_for(
                        line,
                        contact_pt,
                        ctx.body_font,
                        FontStyle::Regular,
                    );
                    let rx = (col.x_mm + col.width_mm - w).max(col.x_mm + left_w + 4.0);
                    canvas.draw_text(
                        col.page_idx,
                        line,
                        rx,
                        right_y,
                        contact_pt,
                        ctx.body_font,
                        FontStyle::Regular,
                        ctx.palette.ink_muted,
                    );
                    right_y -= contact_lh;
                }
            }

            col.cursor_y = left_y.min(right_y) - 1.2;
            canvas.draw_line(
                col.page_idx,
                col.x_mm,
                col.cursor_y,
                col.x_mm + col.width_mm,
                col.cursor_y,
                1.1,
                ctx.palette.accent,
            );
            col.cursor_y -= 3.6 * ctx.density_scale;
        }
        HeaderStyle::LeftAligned => {
            draw_wrapped_text(
                canvas,
                col,
                name,
                name_pt,
                name_lh,
                ctx.heading_font,
                FontStyle::Bold,
                ctx.palette.ink_primary,
            );
            if !headline.is_empty() {
                draw_wrapped_text(
                    canvas,
                    col,
                    headline,
                    headline_pt,
                    headline_lh,
                    ctx.body_font,
                    FontStyle::Regular,
                    ctx.palette.accent,
                );
                col.cursor_y -= 0.8;
            }
            if !contacts.is_empty() {
                let contact_line = contacts.join("  ·  ");
                draw_wrapped_text(
                    canvas,
                    col,
                    &contact_line,
                    contact_pt,
                    contact_lh,
                    ctx.body_font,
                    FontStyle::Regular,
                    ctx.palette.ink_muted,
                );
            }
            col.cursor_y -= 1.4;
            canvas.draw_line(
                col.page_idx,
                col.x_mm,
                col.cursor_y,
                col.x_mm + col.width_mm,
                col.cursor_y,
                1.2,
                ctx.palette.accent,
            );
            col.cursor_y -= 3.6 * ctx.density_scale;
        }
    }
}

fn draw_main_column_header(
    canvas: &mut StyledPdfCanvas,
    ctx: &RenderContext<'_>,
    cv: &CvDocument,
    col: &mut ColumnCursor,
) {
    let name = display_name(cv);
    let headline = display_headline(cv);
    let name_pt = ctx.style.typography.name_size_pt;
    let name_lh = (name_pt * MM_PER_PT * 1.18).max(6.4);
    let headline_pt = (ctx.body_pt + 1.2).min(12.0);
    let headline_lh = (headline_pt * MM_PER_PT * 1.32).max(4.4);

    draw_wrapped_text(
        canvas,
        col,
        name,
        name_pt,
        name_lh,
        ctx.heading_font,
        FontStyle::Bold,
        ctx.palette.ink_primary,
    );
    if !headline.is_empty() {
        draw_wrapped_text(
            canvas,
            col,
            headline,
            headline_pt,
            headline_lh,
            ctx.body_font,
            FontStyle::Regular,
            ctx.palette.accent,
        );
    }
    col.cursor_y -= 1.5;
    canvas.draw_line(
        col.page_idx,
        col.x_mm,
        col.cursor_y,
        col.x_mm + 24.0_f32.min(col.width_mm),
        col.cursor_y,
        1.8,
        ctx.palette.accent,
    );
    col.cursor_y -= 4.2 * ctx.density_scale;
}

fn draw_sidebar_contact(
    canvas: &mut StyledPdfCanvas,
    ctx: &RenderContext<'_>,
    cv: &CvDocument,
    col: &mut ColumnCursor,
) {
    let contacts = collect_contact_parts(cv);
    if contacts.is_empty() {
        return;
    }

    draw_section_heading(canvas, ctx, col, &ctx.labels.contact, true);
    let pt = (ctx.body_pt - 0.7).max(7.8);
    let lh = (pt * MM_PER_PT * 1.42).max(3.8);
    for item in contacts {
        draw_wrapped_text(
            canvas,
            col,
            item,
            pt,
            lh,
            ctx.body_font,
            FontStyle::Regular,
            ctx.palette.ink_body,
        );
        col.cursor_y -= 0.7 * ctx.density_scale;
    }
    col.cursor_y -= 1.2 * ctx.density_scale;
}

fn draw_section(
    canvas: &mut StyledPdfCanvas,
    ctx: &RenderContext<'_>,
    cv: &CvDocument,
    col: &mut ColumnCursor,
    section: CvSectionKey,
    in_sidebar: bool,
) {
    match section {
        CvSectionKey::Summary => {
            if !cv.summary.trim().is_empty() {
                draw_section_heading(canvas, ctx, col, &ctx.labels.profile, in_sidebar);
                draw_aligned_wrapped_text(
                    canvas,
                    col,
                    cv.summary.trim(),
                    ctx.body_pt,
                    ctx.body_lh_mm,
                    ctx.body_font,
                    FontStyle::Regular,
                    ctx.palette.ink_body,
                    ctx.style.typography.paragraph_alignment,
                );
                col.cursor_y -= 1.2 * ctx.density_scale;
            }
        }
        CvSectionKey::Experience => {
            let active: Vec<&TailoredExperience> =
                cv.experiences.iter().filter(|e| e.included).collect();
            if !active.is_empty() {
                draw_section_heading(canvas, ctx, col, &ctx.labels.experience, in_sidebar);
                draw_experience_entries(canvas, ctx, col, &active);
            }
        }
        CvSectionKey::CustomSections => {
            for custom in cv.custom_sections.iter().filter(|s| s.included) {
                let active_items: Vec<_> = custom.items.iter().filter(|i| i.included).collect();
                if !active_items.is_empty() && !custom.title.trim().is_empty() {
                    draw_section_heading(canvas, ctx, col, custom.title.trim(), in_sidebar);
                    draw_custom_section_entries(canvas, ctx, col, custom);
                }
            }
        }
        CvSectionKey::Education => {
            let active: Vec<&TailoredEducation> =
                cv.education.iter().filter(|e| e.included).collect();
            if !active.is_empty() {
                draw_section_heading(canvas, ctx, col, &ctx.labels.education, in_sidebar);
                draw_education_entries(canvas, ctx, col, &active);
            }
        }
        CvSectionKey::Skills => {
            let active: Vec<&TailoredSkill> = cv.skills.iter().filter(|s| s.included).collect();
            if !active.is_empty() {
                draw_section_heading(canvas, ctx, col, &ctx.labels.skills, in_sidebar);
                draw_skills_section(canvas, ctx, col, &active, in_sidebar);
            }
        }
        CvSectionKey::Languages => {
            let active: Vec<&TailoredLanguage> =
                cv.languages.iter().filter(|l| l.included).collect();
            if !active.is_empty() {
                draw_section_heading(canvas, ctx, col, &ctx.labels.languages, in_sidebar);
                draw_languages_section(canvas, ctx, col, &active, in_sidebar);
            }
        }
    }
}

fn draw_section_heading(
    canvas: &mut StyledPdfCanvas,
    ctx: &RenderContext<'_>,
    col: &mut ColumnCursor,
    title: &str,
    in_sidebar: bool,
) {
    if col.cursor_y < col.top_y_mm - 2.0 {
        col.cursor_y -= ctx.section_gap_mm();
    }
    col.ensure_space(canvas, 17.0);

    let heading_pt = (ctx.body_pt - 0.8).clamp(8.0, 9.6);
    match ctx.style.section_heading_style {
        SectionHeadingStyle::UppercaseRule => {
            let upper = title.to_uppercase();
            canvas.draw_text(
                col.page_idx,
                &upper,
                col.x_mm,
                col.cursor_y,
                heading_pt,
                ctx.heading_font,
                FontStyle::Bold,
                ctx.palette.accent,
            );
            col.cursor_y -= 1.8;
            canvas.draw_line(
                col.page_idx,
                col.x_mm,
                col.cursor_y,
                col.x_mm + col.width_mm,
                col.cursor_y,
                0.65,
                ctx.palette.rule_color,
            );
            col.cursor_y -= 4.0 * ctx.density_scale;
        }
        SectionHeadingStyle::LeftAccentBar => {
            let upper = title.to_uppercase();
            canvas.draw_filled_rect(
                col.page_idx,
                col.x_mm,
                col.cursor_y - 0.8,
                1.3,
                3.8,
                ctx.palette.accent,
            );
            canvas.draw_text(
                col.page_idx,
                &upper,
                col.x_mm + 3.2,
                col.cursor_y,
                heading_pt,
                ctx.heading_font,
                FontStyle::Bold,
                ctx.palette.ink_primary,
            );
            col.cursor_y -= 4.5 * ctx.density_scale;
        }
        SectionHeadingStyle::SubtleFill => {
            let upper = title.to_uppercase();
            let fill_rgb = if in_sidebar {
                (1.0, 1.0, 1.0)
            } else {
                ctx.palette.surface_tint
            };
            canvas.draw_filled_rect(
                col.page_idx,
                col.x_mm,
                col.cursor_y - 1.4,
                col.width_mm,
                5.0,
                fill_rgb,
            );
            canvas.draw_text(
                col.page_idx,
                &upper,
                col.x_mm + 2.2,
                col.cursor_y,
                heading_pt,
                ctx.heading_font,
                FontStyle::Bold,
                ctx.palette.accent,
            );
            col.cursor_y -= 5.2 * ctx.density_scale;
        }
        SectionHeadingStyle::MinimalUnderline => {
            let title_pt = (heading_pt + 1.0).min(10.8);
            canvas.draw_text(
                col.page_idx,
                title,
                col.x_mm,
                col.cursor_y,
                title_pt,
                ctx.heading_font,
                FontStyle::Bold,
                ctx.palette.ink_primary,
            );
            col.cursor_y -= 1.8;
            canvas.draw_line(
                col.page_idx,
                col.x_mm,
                col.cursor_y,
                col.x_mm + 16.0_f32.min(col.width_mm),
                col.cursor_y,
                1.4,
                ctx.palette.accent,
            );
            col.cursor_y -= 4.2 * ctx.density_scale;
        }
    }
}

fn draw_experience_entries(
    canvas: &mut StyledPdfCanvas,
    ctx: &RenderContext<'_>,
    col: &mut ColumnCursor,
    entries: &[&TailoredExperience],
) {
    let role_pt = (ctx.body_pt + 0.5).min(11.4);
    let role_lh = (role_pt * MM_PER_PT * 1.32).max(4.1);
    let meta_pt = (ctx.body_pt - 0.5).max(8.0);
    let meta_lh = (meta_pt * MM_PER_PT * 1.35).max(3.9);

    for (idx, exp) in entries.iter().enumerate() {
        if idx > 0 {
            col.cursor_y -= 2.8 * ctx.density_scale;
        }
        col.ensure_space(canvas, 15.0);

        let date_range = format_date_range(
            &exp.start_date,
            exp.end_date.as_deref(),
            exp.current,
            &ctx.labels.present,
        );
        draw_left_right_row(
            canvas,
            col,
            &exp.role,
            role_pt,
            role_lh,
            ctx.body_font,
            FontStyle::Bold,
            ctx.palette.ink_primary,
            &date_range,
            meta_pt,
            ctx.body_font,
            FontStyle::Regular,
            ctx.palette.ink_muted,
        );

        let org_line = if exp.location.trim().is_empty() {
            exp.company.clone()
        } else {
            format!("{}  ·  {}", exp.company, exp.location)
        };
        if !org_line.trim().is_empty() {
            draw_wrapped_text(
                canvas,
                col,
                &org_line,
                meta_pt,
                meta_lh,
                ctx.body_font,
                FontStyle::Italic,
                ctx.palette.ink_muted,
            );
        }
        col.cursor_y -= 0.7 * ctx.density_scale;

        for bullet in &exp.highlights {
            if !bullet.trim().is_empty() {
                draw_bullet(canvas, ctx, col, bullet.trim());
            }
        }
    }
}

fn draw_custom_section_entries(
    canvas: &mut StyledPdfCanvas,
    ctx: &RenderContext<'_>,
    col: &mut ColumnCursor,
    section: &TailoredCustomSection,
) {
    let title_pt = (ctx.body_pt + 0.5).min(11.4);
    let title_lh = (title_pt * MM_PER_PT * 1.32).max(4.1);
    let meta_pt = (ctx.body_pt - 0.5).max(8.0);
    let meta_lh = (meta_pt * MM_PER_PT * 1.35).max(3.9);

    let active_items: Vec<_> = section.items.iter().filter(|i| i.included).collect();
    for (idx, item) in active_items.iter().enumerate() {
        if idx > 0 {
            col.cursor_y -= 2.6 * ctx.density_scale;
        }
        col.ensure_space(canvas, 14.0);

        let date_range = format_date_range(
            &item.start_date,
            item.end_date.as_deref(),
            item.current,
            &ctx.labels.present,
        );
        draw_left_right_row(
            canvas,
            col,
            &item.title,
            title_pt,
            title_lh,
            ctx.body_font,
            FontStyle::Bold,
            ctx.palette.ink_primary,
            &date_range,
            meta_pt,
            ctx.body_font,
            FontStyle::Regular,
            ctx.palette.ink_muted,
        );

        let meta_parts: Vec<&str> = [
            item.subtitle.trim(),
            item.location.trim(),
            item.url.trim(),
        ]
        .into_iter()
        .filter(|s| !s.is_empty())
        .collect();
        if !meta_parts.is_empty() {
            draw_wrapped_text(
                canvas,
                col,
                &meta_parts.join("  ·  "),
                meta_pt,
                meta_lh,
                ctx.body_font,
                FontStyle::Italic,
                ctx.palette.ink_muted,
            );
        }
        col.cursor_y -= 0.6 * ctx.density_scale;

        for bullet in &item.highlights {
            if !bullet.trim().is_empty() {
                draw_bullet(canvas, ctx, col, bullet.trim());
            }
        }
    }
}

fn draw_education_entries(
    canvas: &mut StyledPdfCanvas,
    ctx: &RenderContext<'_>,
    col: &mut ColumnCursor,
    entries: &[&TailoredEducation],
) {
    let title_pt = (ctx.body_pt + 0.4).min(11.2);
    let title_lh = (title_pt * MM_PER_PT * 1.32).max(4.1);
    let meta_pt = (ctx.body_pt - 0.5).max(8.0);
    let meta_lh = (meta_pt * MM_PER_PT * 1.35).max(3.9);

    for (idx, edu) in entries.iter().enumerate() {
        if idx > 0 {
            col.cursor_y -= 2.4 * ctx.density_scale;
        }
        col.ensure_space(canvas, 13.0);

        let degree_line = if edu.field_of_study.trim().is_empty() {
            edu.degree.clone()
        } else {
            format!("{}, {}", edu.degree, edu.field_of_study)
        };
        let date_range = format_date_range(
            &edu.start_date,
            edu.end_date.as_deref(),
            false,
            &ctx.labels.present,
        );

        draw_left_right_row(
            canvas,
            col,
            &degree_line,
            title_pt,
            title_lh,
            ctx.body_font,
            FontStyle::Bold,
            ctx.palette.ink_primary,
            &date_range,
            meta_pt,
            ctx.body_font,
            FontStyle::Regular,
            ctx.palette.ink_muted,
        );

        let mut inst_parts = vec![edu.institution.as_str()];
        if !edu.location.trim().is_empty() {
            inst_parts.push(edu.location.trim());
        }
        if !edu.honors.trim().is_empty() {
            inst_parts.push(edu.honors.trim());
        }
        draw_wrapped_text(
            canvas,
            col,
            &inst_parts.join("  ·  "),
            meta_pt,
            meta_lh,
            ctx.body_font,
            FontStyle::Italic,
            ctx.palette.ink_muted,
        );

        for bullet in &edu.highlights {
            if !bullet.trim().is_empty() {
                draw_bullet(canvas, ctx, col, bullet.trim());
            }
        }
    }
}

fn draw_skills_section(
    canvas: &mut StyledPdfCanvas,
    ctx: &RenderContext<'_>,
    col: &mut ColumnCursor,
    skills: &[&TailoredSkill],
    in_sidebar: bool,
) {
    let mut grouped: Vec<(String, Vec<String>)> = Vec::new();
    for skill in skills {
        let cat = if skill.category.trim().is_empty() {
            ctx.labels.core_skills.clone()
        } else {
            skill.category.trim().to_string()
        };
        if let Some((_, list)) = grouped.iter_mut().find(|(c, _)| c == &cat) {
            list.push(skill.name.clone());
        } else {
            grouped.push((cat, vec![skill.name.clone()]));
        }
    }

    let pt = if in_sidebar {
        (ctx.body_pt - 0.6).max(7.9)
    } else {
        (ctx.body_pt - 0.2).max(8.2)
    };
    let lh = (pt * MM_PER_PT * 1.44).max(3.9);

    match ctx.style.skills_style {
        SkillsDisplayStyle::GroupedInline => {
            for (category, names) in grouped {
                draw_labeled_row(
                    canvas,
                    col,
                    &category,
                    &names.join(", "),
                    pt,
                    lh,
                    ctx.body_font,
                    ctx.palette.ink_primary,
                    ctx.palette.ink_body,
                );
            }
        }
        SkillsDisplayStyle::Stacked => {
            for (idx, (category, names)) in grouped.iter().enumerate() {
                if idx > 0 {
                    col.cursor_y -= 1.4 * ctx.density_scale;
                }
                draw_wrapped_text(
                    canvas,
                    col,
                    category,
                    pt,
                    lh * 0.92,
                    ctx.body_font,
                    FontStyle::Bold,
                    ctx.palette.ink_primary,
                );
                draw_wrapped_text(
                    canvas,
                    col,
                    &names.join(", "),
                    pt,
                    lh,
                    ctx.body_font,
                    FontStyle::Regular,
                    ctx.palette.ink_body,
                );
            }
        }
        SkillsDisplayStyle::Pills => {
            let pill_pt = (pt - 0.3).max(7.6);
            let pill_h = 4.6;
            let pad_x = 2.0;
            let gap_x = 1.6;
            let gap_y = 1.6;
            let pill_bg = if in_sidebar {
                (1.0, 1.0, 1.0)
            } else {
                ctx.palette.surface_tint
            };

            for (idx, (category, names)) in grouped.iter().enumerate() {
                if idx > 0 {
                    col.cursor_y -= 1.8 * ctx.density_scale;
                }
                draw_wrapped_text(
                    canvas,
                    col,
                    category,
                    pt,
                    lh * 0.92,
                    ctx.body_font,
                    FontStyle::Bold,
                    ctx.palette.ink_primary,
                );
                col.cursor_y -= 0.4;

                let mut x = col.x_mm;
                let max_x = col.x_mm + col.width_mm;
                col.ensure_space(canvas, pill_h + 1.5);

                for name in names {
                    let text_w = canvas.metrics.measure_width_mm_for(
                        name,
                        pill_pt,
                        ctx.body_font,
                        FontStyle::Regular,
                    );
                    let pill_w = (text_w + pad_x * 2.0).min(col.width_mm);

                    if x > col.x_mm && x + pill_w > max_x {
                        x = col.x_mm;
                        col.cursor_y -= pill_h + gap_y;
                        col.ensure_space(canvas, pill_h + 1.5);
                    }

                    canvas.draw_filled_rect(
                        col.page_idx,
                        x,
                        col.cursor_y - 1.2,
                        pill_w,
                        pill_h,
                        pill_bg,
                    );
                    canvas.draw_text(
                        col.page_idx,
                        name,
                        x + pad_x,
                        col.cursor_y + 0.2,
                        pill_pt,
                        ctx.body_font,
                        FontStyle::Regular,
                        ctx.palette.ink_body,
                    );
                    x += pill_w + gap_x;
                }

                col.cursor_y -= pill_h + 1.0;
            }
        }
    }
}

fn draw_languages_section(
    canvas: &mut StyledPdfCanvas,
    ctx: &RenderContext<'_>,
    col: &mut ColumnCursor,
    languages: &[&TailoredLanguage],
    in_sidebar: bool,
) {
    let pt = if in_sidebar {
        (ctx.body_pt - 0.6).max(7.9)
    } else {
        (ctx.body_pt - 0.2).max(8.2)
    };
    let lh = (pt * MM_PER_PT * 1.42).max(3.9);

    if in_sidebar {
        for lang in languages {
            let line = if lang.proficiency.trim().is_empty() {
                lang.name.clone()
            } else {
                format!("{} - {}", lang.name, lang.proficiency)
            };
            draw_wrapped_text(
                canvas,
                col,
                &line,
                pt,
                lh,
                ctx.body_font,
                FontStyle::Regular,
                ctx.palette.ink_body,
            );
            col.cursor_y -= 0.4 * ctx.density_scale;
        }
    } else {
        let formatted: Vec<String> = languages
            .iter()
            .map(|l| {
                if l.proficiency.trim().is_empty() {
                    l.name.clone()
                } else {
                    format!("{} ({})", l.name, l.proficiency)
                }
            })
            .collect();
        draw_aligned_wrapped_text(
            canvas,
            col,
            &formatted.join("   ·   "),
            pt,
            lh,
            ctx.body_font,
            FontStyle::Regular,
            ctx.palette.ink_body,
            ctx.style.typography.paragraph_alignment,
        );
    }
}

#[allow(clippy::too_many_arguments)]
fn draw_wrapped_text(
    canvas: &mut StyledPdfCanvas,
    col: &mut ColumnCursor,
    text: &str,
    size_pt: f32,
    line_height_mm: f32,
    family: PdfFontFamily,
    style: FontStyle,
    rgb: (f32, f32, f32),
) {
    draw_aligned_wrapped_text(
        canvas,
        col,
        text,
        size_pt,
        line_height_mm,
        family,
        style,
        rgb,
        ParagraphAlignment::Left,
    );
}

#[allow(clippy::too_many_arguments)]
fn draw_centered_wrapped(
    canvas: &mut StyledPdfCanvas,
    col: &mut ColumnCursor,
    text: &str,
    size_pt: f32,
    line_height_mm: f32,
    family: PdfFontFamily,
    style: FontStyle,
    rgb: (f32, f32, f32),
) {
    draw_aligned_wrapped_text(
        canvas,
        col,
        text,
        size_pt,
        line_height_mm,
        family,
        style,
        rgb,
        ParagraphAlignment::Center,
    );
}

#[allow(clippy::too_many_arguments)]
fn draw_aligned_wrapped_text(
    canvas: &mut StyledPdfCanvas,
    col: &mut ColumnCursor,
    text: &str,
    size_pt: f32,
    line_height_mm: f32,
    family: PdfFontFamily,
    style: FontStyle,
    rgb: (f32, f32, f32),
    alignment: ParagraphAlignment,
) {
    for paragraph in text.split('\n') {
        let trimmed = paragraph.trim();
        if trimmed.is_empty() {
            continue;
        }
        let lines = canvas
            .metrics
            .wrap_lines_for(trimmed, size_pt, family, style, col.width_mm);
        let line_count = lines.len();
        for (idx, line) in lines.iter().enumerate() {
            col.ensure_space(canvas, line_height_mm + 1.0);
            draw_single_aligned_line(
                canvas,
                col.page_idx,
                line,
                col.x_mm,
                col.cursor_y,
                col.width_mm,
                size_pt,
                family,
                style,
                rgb,
                alignment,
                idx + 1 == line_count,
            );
            col.cursor_y -= line_height_mm;
        }
    }
}

/// Computes justified word x-positions within `[x_mm, x_mm + width_mm]`.
/// Returns `None` when the line should fall back to standard left alignment (e.g. single word,
/// last line of a paragraph, or excessive inter-word gap that would cause whitespace rivers).
fn compute_justified_word_positions(
    words: &[&str],
    word_widths_mm: &[f32],
    x_mm: f32,
    width_mm: f32,
    normal_space_mm: f32,
) -> Option<Vec<f32>> {
    if words.len() <= 1 || words.len() != word_widths_mm.len() {
        return None;
    }
    let total_words_w: f32 = word_widths_mm.iter().sum();
    let gaps = (words.len() - 1) as f32;
    let gap_mm = (width_mm - total_words_w) / gaps;
    let space_ref = normal_space_mm.max(0.45);
    if gap_mm < space_ref * 0.65 || gap_mm > space_ref * 4.5 {
        return None;
    }

    let mut positions = Vec::with_capacity(words.len());
    let mut cur_x = x_mm;
    for w in word_widths_mm {
        positions.push(cur_x);
        cur_x += w + gap_mm;
    }
    Some(positions)
}

#[allow(clippy::too_many_arguments)]
fn draw_single_aligned_line(
    canvas: &StyledPdfCanvas,
    page_idx: usize,
    line: &str,
    x_mm: f32,
    y_mm: f32,
    width_mm: f32,
    size_pt: f32,
    family: PdfFontFamily,
    style: FontStyle,
    rgb: (f32, f32, f32),
    alignment: ParagraphAlignment,
    is_last_line: bool,
) {
    match alignment {
        ParagraphAlignment::Left => {
            canvas.draw_text(page_idx, line, x_mm, y_mm, size_pt, family, style, rgb);
        }
        ParagraphAlignment::Center => {
            let w = canvas
                .metrics
                .measure_width_mm_for(line, size_pt, family, style);
            let cx = x_mm + ((width_mm - w) / 2.0).max(0.0);
            canvas.draw_text(page_idx, line, cx, y_mm, size_pt, family, style, rgb);
        }
        ParagraphAlignment::Right => {
            let w = canvas
                .metrics
                .measure_width_mm_for(line, size_pt, family, style);
            let rx = x_mm + (width_mm - w).max(0.0);
            canvas.draw_text(page_idx, line, rx, y_mm, size_pt, family, style, rgb);
        }
        ParagraphAlignment::Justify => {
            if is_last_line {
                canvas.draw_text(page_idx, line, x_mm, y_mm, size_pt, family, style, rgb);
                return;
            }
            let words: Vec<&str> = line.split_whitespace().collect();
            let word_widths: Vec<f32> = words
                .iter()
                .map(|w| canvas.metrics.measure_width_mm_for(w, size_pt, family, style))
                .collect();
            let normal_space = canvas
                .metrics
                .measure_width_mm_for(" ", size_pt, family, style);

            if let Some(positions) = compute_justified_word_positions(
                &words,
                &word_widths,
                x_mm,
                width_mm,
                normal_space,
            ) {
                for (word, wx) in words.iter().zip(positions.iter()) {
                    canvas.draw_text(page_idx, word, *wx, y_mm, size_pt, family, style, rgb);
                }
            } else {
                canvas.draw_text(page_idx, line, x_mm, y_mm, size_pt, family, style, rgb);
            }
        }
    }
}

fn draw_bullet(
    canvas: &mut StyledPdfCanvas,
    ctx: &RenderContext<'_>,
    col: &mut ColumnCursor,
    text: &str,
) {
    let size_pt = (ctx.body_pt - 0.2).max(8.2);
    let line_height_mm = (size_pt * MM_PER_PT * ctx.style.typography.line_height).max(3.8);
    let alignment = ctx.style.typography.paragraph_alignment;
    let glyph = ctx.style.bullet_style.glyph();

    match alignment {
        ParagraphAlignment::Left | ParagraphAlignment::Justify => {
            let bullet_x = col.x_mm + 1.2;
            let text_x = col.x_mm + 4.8;
            let max_w = (col.width_mm - 4.8).max(20.0);

            let paragraphs: Vec<Vec<String>> = text
                .split('\n')
                .map(str::trim)
                .filter(|p| !p.is_empty())
                .map(|p| {
                    canvas
                        .metrics
                        .wrap_lines_for(p, size_pt, ctx.body_font, FontStyle::Regular, max_w)
                })
                .filter(|lines| !lines.is_empty())
                .collect();

            if paragraphs.is_empty() {
                return;
            }

            let mut drew_bullet = false;
            for lines in &paragraphs {
                let line_count = lines.len();
                for (idx, line) in lines.iter().enumerate() {
                    col.ensure_space(canvas, line_height_mm + 1.0);
                    if !drew_bullet {
                        canvas.draw_text(
                            col.page_idx,
                            glyph,
                            bullet_x,
                            col.cursor_y,
                            size_pt,
                            PdfFontFamily::Sans,
                            FontStyle::Bold,
                            ctx.palette.accent,
                        );
                        drew_bullet = true;
                    }
                    draw_single_aligned_line(
                        canvas,
                        col.page_idx,
                        line,
                        text_x,
                        col.cursor_y,
                        max_w,
                        size_pt,
                        ctx.body_font,
                        FontStyle::Regular,
                        ctx.palette.ink_body,
                        alignment,
                        idx + 1 == line_count,
                    );
                    col.cursor_y -= line_height_mm;
                }
            }
        }
        ParagraphAlignment::Right => {
            let glyph_w = canvas
                .metrics
                .measure_width_mm_for(glyph, size_pt, PdfFontFamily::Sans, FontStyle::Bold);
            let bullet_x = (col.x_mm + col.width_mm - 1.2 - glyph_w).max(col.x_mm);
            let max_w = (col.width_mm - 4.8).max(20.0);

            let lines = canvas
                .metrics
                .wrap_lines_for(text, size_pt, ctx.body_font, FontStyle::Regular, max_w);
            if lines.is_empty() {
                return;
            }

            col.ensure_space(canvas, line_height_mm + 1.0);
            canvas.draw_text(
                col.page_idx,
                glyph,
                bullet_x,
                col.cursor_y,
                size_pt,
                PdfFontFamily::Sans,
                FontStyle::Bold,
                ctx.palette.accent,
            );

            for (idx, line) in lines.iter().enumerate() {
                if idx > 0 {
                    col.ensure_space(canvas, line_height_mm + 1.0);
                }
                draw_single_aligned_line(
                    canvas,
                    col.page_idx,
                    line,
                    col.x_mm,
                    col.cursor_y,
                    max_w,
                    size_pt,
                    ctx.body_font,
                    FontStyle::Regular,
                    ctx.palette.ink_body,
                    ParagraphAlignment::Right,
                    idx + 1 == lines.len(),
                );
                col.cursor_y -= line_height_mm;
            }
        }
        ParagraphAlignment::Center => {
            let glyph_w = canvas
                .metrics
                .measure_width_mm_for(glyph, size_pt, PdfFontFamily::Sans, FontStyle::Bold);
            let gap = 1.8_f32;
            let lines = canvas.metrics.wrap_lines_with_first_indent_for(
                text,
                size_pt,
                ctx.body_font,
                FontStyle::Regular,
                col.width_mm,
                glyph_w + gap,
            );
            if lines.is_empty() {
                return;
            }

            for (idx, line) in lines.iter().enumerate() {
                col.ensure_space(canvas, line_height_mm + 1.0);
                if idx == 0 {
                    let line_w = canvas.metrics.measure_width_mm_for(
                        line,
                        size_pt,
                        ctx.body_font,
                        FontStyle::Regular,
                    );
                    let total_w = glyph_w + gap + line_w;
                    let start_x = col.x_mm + ((col.width_mm - total_w) / 2.0).max(0.0);
                    canvas.draw_text(
                        col.page_idx,
                        glyph,
                        start_x,
                        col.cursor_y,
                        size_pt,
                        PdfFontFamily::Sans,
                        FontStyle::Bold,
                        ctx.palette.accent,
                    );
                    if !line.is_empty() {
                        canvas.draw_text(
                            col.page_idx,
                            line,
                            start_x + glyph_w + gap,
                            col.cursor_y,
                            size_pt,
                            ctx.body_font,
                            FontStyle::Regular,
                            ctx.palette.ink_body,
                        );
                    }
                } else {
                    draw_single_aligned_line(
                        canvas,
                        col.page_idx,
                        line,
                        col.x_mm,
                        col.cursor_y,
                        col.width_mm,
                        size_pt,
                        ctx.body_font,
                        FontStyle::Regular,
                        ctx.palette.ink_body,
                        ParagraphAlignment::Center,
                        idx + 1 == lines.len(),
                    );
                }
                col.cursor_y -= line_height_mm;
            }
        }
    }

    col.cursor_y -= 0.65 * ctx.density_scale;
}

#[allow(clippy::too_many_arguments)]
fn draw_left_right_row(
    canvas: &mut StyledPdfCanvas,
    col: &mut ColumnCursor,
    left: &str,
    left_pt: f32,
    left_lh: f32,
    left_family: PdfFontFamily,
    left_style: FontStyle,
    left_rgb: (f32, f32, f32),
    right: &str,
    right_pt: f32,
    right_family: PdfFontFamily,
    right_style: FontStyle,
    right_rgb: (f32, f32, f32),
) {
    col.ensure_space(canvas, left_lh + 1.5);
    let right_w = if right.is_empty() {
        0.0
    } else {
        canvas
            .metrics
            .measure_width_mm_for(right, right_pt, right_family, right_style)
    };
    let max_left_w = (col.width_mm - right_w - if right_w > 0.0 { 5.0 } else { 0.0 }).max(32.0);
    let left_lines = canvas
        .metrics
        .wrap_lines_for(left, left_pt, left_family, left_style, max_left_w);

    if let Some((first, rest)) = left_lines.split_first() {
        canvas.draw_text(
            col.page_idx,
            first,
            col.x_mm,
            col.cursor_y,
            left_pt,
            left_family,
            left_style,
            left_rgb,
        );
        if !right.is_empty() {
            let right_x = (col.x_mm + col.width_mm - right_w).max(col.x_mm);
            canvas.draw_text(
                col.page_idx,
                right,
                right_x,
                col.cursor_y,
                right_pt,
                right_family,
                right_style,
                right_rgb,
            );
        }
        col.cursor_y -= left_lh;

        for line in rest {
            col.ensure_space(canvas, left_lh + 1.0);
            canvas.draw_text(
                col.page_idx,
                line,
                col.x_mm,
                col.cursor_y,
                left_pt,
                left_family,
                left_style,
                left_rgb,
            );
            col.cursor_y -= left_lh;
        }
    }
}

#[allow(clippy::too_many_arguments)]
fn draw_labeled_row(
    canvas: &mut StyledPdfCanvas,
    col: &mut ColumnCursor,
    label: &str,
    value: &str,
    size_pt: f32,
    line_height_mm: f32,
    family: PdfFontFamily,
    label_rgb: (f32, f32, f32),
    value_rgb: (f32, f32, f32),
) {
    let prefix = format!("{label}: ");
    let prefix_w = canvas
        .metrics
        .measure_width_mm_for(&prefix, size_pt, family, FontStyle::Bold);
    let lines = canvas.metrics.wrap_lines_with_first_indent_for(
        value,
        size_pt,
        family,
        FontStyle::Regular,
        col.width_mm,
        prefix_w,
    );

    col.ensure_space(canvas, line_height_mm + 1.0);
    canvas.draw_text(
        col.page_idx,
        &prefix,
        col.x_mm,
        col.cursor_y,
        size_pt,
        family,
        FontStyle::Bold,
        label_rgb,
    );

    if lines.is_empty() {
        col.cursor_y -= line_height_mm;
        return;
    }

    for (idx, line) in lines.iter().enumerate() {
        if idx == 0 {
            if !line.is_empty() {
                canvas.draw_text(
                    col.page_idx,
                    line,
                    col.x_mm + prefix_w,
                    col.cursor_y,
                    size_pt,
                    family,
                    FontStyle::Regular,
                    value_rgb,
                );
            }
            col.cursor_y -= line_height_mm;
        } else {
            col.ensure_space(canvas, line_height_mm + 1.0);
            canvas.draw_text(
                col.page_idx,
                line,
                col.x_mm,
                col.cursor_y,
                size_pt,
                family,
                FontStyle::Regular,
                value_rgb,
            );
            col.cursor_y -= line_height_mm;
        }
    }
}

fn format_date_range(start: &str, end: Option<&str>, current: bool, present_label: &str) -> String {
    let s = start.trim();
    let e = if current {
        let trimmed = present_label.trim();
        if trimmed.is_empty() {
            "Present"
        } else {
            trimmed
        }
    } else {
        end.map(str::trim).unwrap_or("")
    };
    match (s.is_empty(), e.is_empty()) {
        (true, true) => String::new(),
        (false, true) => s.to_string(),
        (true, false) => e.to_string(),
        (false, false) => format!("{s} – {e}"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::cv::{
        TailoredEducation, TailoredExperience, TailoredLanguage, TailoredSkill,
    };
    use crate::domain::profile::ContactInfo;
    use crate::domain::template::{classic_editorial_style, modern_executive_style};

    fn sample_cv() -> CvDocument {
        CvDocument {
            contact: ContactInfo {
                full_name: "Elena Rostova".into(),
                headline: "Principal Product Architect".into(),
                email: "elena@example.com".into(),
                phone: "+49 30 1234567".into(),
                location: "Berlin, Germany".into(),
                website: "elena.design".into(),
                linkedin: "linkedin.com/in/elena".into(),
                github: "github.com/elena".into(),
            },
            target_role: "VP of Design Systems & Frontend Architecture".into(),
            summary: "Product-minded architect delivering accessible, high-craft desktop and web tools with crisp visual hierarchy.".into(),
            experiences: vec![TailoredExperience {
                source_id: "exp-1".into(),
                role: "Staff Frontend Architect".into(),
                company: "Atelier Systems".into(),
                location: "Berlin".into(),
                start_date: "2021-02".into(),
                end_date: None,
                current: true,
                highlights: vec![
                    "Designed declarative theme token architecture across 14 product teams.".into(),
                    "Cut PDF generation regressions to zero using shared rendering specifications.".into(),
                ],
                included: true,
            }],
            education: vec![TailoredEducation {
                source_id: "edu-1".into(),
                degree: "MSc".into(),
                field_of_study: "Computer Science".into(),
                institution: "TU Berlin".into(),
                location: "Berlin".into(),
                start_date: "2015".into(),
                end_date: Some("2018".into()),
                honors: "Summa Cum Laude".into(),
                highlights: vec![],
                included: true,
            }],
            skills: vec![
                TailoredSkill {
                    source_id: "s1".into(),
                    name: "TypeScript".into(),
                    category: "Languages".into(),
                    included: true,
                },
                TailoredSkill {
                    source_id: "s2".into(),
                    name: "Rust".into(),
                    category: "Languages".into(),
                    included: true,
                },
            ],
            languages: vec![
                TailoredLanguage {
                    source_id: "l1".into(),
                    name: "English".into(),
                    proficiency: "Fluent".into(),
                    included: true,
                },
                TailoredLanguage {
                    source_id: "l2".into(),
                    name: "German".into(),
                    proficiency: "Native".into(),
                    included: true,
                },
            ],
            custom_sections: vec![TailoredCustomSection {
                source_id: "sec-oss".into(),
                title: "Open Source".into(),
                items: vec![crate::domain::cv::TailoredCustomSectionItem {
                    source_id: "oss-1".into(),
                    title: "Paperpuff".into(),
                    subtitle: "Creator & Maintainer".into(),
                    location: String::new(),
                    url: "github.com/vmiguellima/paperpuff".into(),
                    start_date: "2026-01".into(),
                    end_date: None,
                    current: true,
                    highlights: vec![
                        "Built a local-first AI CV tailoring desktop app with declarative PDF rendering.".into(),
                    ],
                    included: true,
                }],
                included: true,
            }],
            language: None,
            labels: None,
        }
    }

    #[test]
    fn renders_modern_executive_two_column_pdf() {
        let cv = sample_cv();
        let bytes = render_styled_cv_pdf(&modern_executive_style(), &cv, PageSize::A4).unwrap();
        assert!(bytes.starts_with(b"%PDF-1."));
        assert!(bytes.len() > 3000);
    }

    #[test]
    fn renders_custom_accent_banner_right_sidebar_serif_pdf() {
        let cv = sample_cv();
        let mut style = classic_editorial_style();
        style.structure = TemplateStructure::TwoColumnSidebar;
        style.sidebar_position = SidebarPosition::Right;
        style.header_style = HeaderStyle::AccentBanner;
        style.section_heading_style = SectionHeadingStyle::SubtleFill;
        style.skills_style = SkillsDisplayStyle::Pills;
        style.typography.font_family = FontFamilyChoice::Serif;
        style.palette.accent = "#1B4332".into();

        let bytes = render_styled_cv_pdf(&style, &cv, PageSize::Letter).unwrap();
        assert!(bytes.starts_with(b"%PDF-1."));
        assert!(bytes.len() > 3000);
    }

    #[test]
    fn renders_all_paragraph_alignments_including_justified_multiline_paragraphs() {
        let mut cv = sample_cv();
        cv.summary = "Product-minded architect delivering accessible, high-craft desktop and web tools with crisp visual hierarchy across macOS, Windows, and Linux.\nSecond paragraph covering cross-functional leadership and resilient design systems.".into();
        cv.experiences[0].highlights.push(
            "Architected a unified declarative layout engine with exact preview-to-PDF rendering parity across single-column and two-column resumes.".into(),
        );

        for alignment in [
            ParagraphAlignment::Left,
            ParagraphAlignment::Center,
            ParagraphAlignment::Right,
            ParagraphAlignment::Justify,
        ] {
            let mut style = classic_editorial_style();
            style.typography.paragraph_alignment = alignment;
            let bytes = render_styled_cv_pdf(&style, &cv, PageSize::A4).unwrap();
            assert!(bytes.starts_with(b"%PDF-1."));
            assert!(bytes.len() > 3000);
        }
    }

    #[test]
    fn computes_justified_word_positions_and_guards_against_rivers() {
        // 3 words of 10mm each inside 34mm box -> 2 gaps of 2.0mm (normal space 1.0mm -> valid).
        let pos = compute_justified_word_positions(&["one", "two", "three"], &[10.0, 10.0, 10.0], 15.0, 34.0, 1.0)
            .expect("should justify normal line");
        assert_eq!(pos.len(), 3);
        assert!((pos[0] - 15.0).abs() < 0.01);
        assert!((pos[1] - 27.0).abs() < 0.01);
        assert!((pos[2] - 39.0).abs() < 0.01);
        // Right edge of last word aligns flush with x_mm + width_mm (15 + 34 = 49).
        assert!((pos[2] + 10.0 - 49.0).abs() < 0.01);

        // Single word returns None (left-aligned fallback).
        assert!(compute_justified_word_positions(&["solo"], &[10.0], 15.0, 50.0, 1.0).is_none());

        // Huge whitespace river (> 4.5x space) returns None (left-aligned fallback).
        assert!(
            compute_justified_word_positions(&["short", "line"], &[10.0, 10.0], 15.0, 80.0, 1.0)
                .is_none()
        );
    }
}
