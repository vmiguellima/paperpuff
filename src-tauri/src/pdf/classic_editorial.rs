use std::io::{BufWriter, Cursor};

use printpdf::{
    Color, IndirectFontRef, Line, Mm, PdfDocument, PdfDocumentReference, PdfLayerIndex,
    PdfPageIndex, Point, Rgb,
};

use crate::domain::cv::{CvDocument, CvLayoutMeta, DEFAULT_LAYOUT_ID};
use crate::domain::settings::PageSize;
use crate::error::{AppError, AppResult};
use crate::pdf::fonts::{FontMetrics, FontStyle, BOLD_TTF, ITALIC_TTF, REGULAR_TTF};
use crate::pdf::PdfLayoutRenderer;

const MARGIN_X_MM: f32 = 18.0;
const MARGIN_TOP_MM: f32 = 18.0;
const MARGIN_BOTTOM_MM: f32 = 16.0;

/// Clean, single-column Swiss editorial CV layout optimized for readability and ATS parsing.
pub struct ClassicEditorialPdfRenderer;

impl ClassicEditorialPdfRenderer {
    pub fn new() -> Self {
        Self
    }
}

impl Default for ClassicEditorialPdfRenderer {
    fn default() -> Self {
        Self::new()
    }
}

struct PdfCanvas {
    doc: PdfDocumentReference,
    page_w: f32,
    page_h: f32,
    current_page: PdfPageIndex,
    current_layer: PdfLayerIndex,
    cursor_y: f32,
    font_regular: IndirectFontRef,
    font_bold: IndirectFontRef,
    font_italic: IndirectFontRef,
    metrics: FontMetrics,
}

#[derive(Clone, Copy)]
struct TextStyle {
    size_pt: f32,
    line_height_mm: f32,
    font: FontStyle,
    rgb: (f32, f32, f32),
}

impl PdfCanvas {
    fn new(title: &str, page_size: PageSize) -> AppResult<Self> {
        let (page_w, page_h) = match page_size {
            PageSize::A4 => (210.0_f32, 297.0_f32),
            PageSize::Letter => (215.9_f32, 279.4_f32),
        };

        let (doc, page, layer) = PdfDocument::new(title, Mm(page_w), Mm(page_h), "Layer 1");

        let font_regular = doc
            .add_external_font(Cursor::new(REGULAR_TTF))
            .map_err(|e| AppError::Pdf(format!("Failed to embed regular font: {e}")))?;
        let font_bold = doc
            .add_external_font(Cursor::new(BOLD_TTF))
            .map_err(|e| AppError::Pdf(format!("Failed to embed bold font: {e}")))?;
        let font_italic = doc
            .add_external_font(Cursor::new(ITALIC_TTF))
            .map_err(|e| AppError::Pdf(format!("Failed to embed italic font: {e}")))?;

        Ok(Self {
            doc,
            page_w,
            page_h,
            current_page: page,
            current_layer: layer,
            cursor_y: page_h - MARGIN_TOP_MM,
            font_regular,
            font_bold,
            font_italic,
            metrics: FontMetrics::load(),
        })
    }

    fn content_width(&self) -> f32 {
        self.page_w - (MARGIN_X_MM * 2.0)
    }

    fn font_ref(&self, style: FontStyle) -> &IndirectFontRef {
        match style {
            FontStyle::Regular => &self.font_regular,
            FontStyle::Bold => &self.font_bold,
            FontStyle::Italic => &self.font_italic,
        }
    }

    fn ensure_space(&mut self, needed_mm: f32) {
        if self.cursor_y - needed_mm < MARGIN_BOTTOM_MM {
            let (page, layer) = self
                .doc
                .add_page(Mm(self.page_w), Mm(self.page_h), "Layer 1");
            self.current_page = page;
            self.current_layer = layer;
            self.cursor_y = self.page_h - MARGIN_TOP_MM;
        }
    }

    fn draw_text(
        &self,
        text: &str,
        x_mm: f32,
        y_mm: f32,
        size_pt: f32,
        style: FontStyle,
        rgb: (f32, f32, f32),
    ) {
        let layer = self.doc.get_page(self.current_page).get_layer(self.current_layer);
        layer.set_fill_color(Color::Rgb(Rgb::new(rgb.0, rgb.1, rgb.2, None)));
        layer.use_text(text, size_pt, Mm(x_mm), Mm(y_mm), self.font_ref(style));
    }

    fn draw_rule(&self, y_mm: f32, thickness_pt: f32, rgb: (f32, f32, f32)) {
        let layer = self.doc.get_page(self.current_page).get_layer(self.current_layer);
        layer.set_outline_color(Color::Rgb(Rgb::new(rgb.0, rgb.1, rgb.2, None)));
        layer.set_outline_thickness(thickness_pt);
        let line = Line {
            points: vec![
                (Point::new(Mm(MARGIN_X_MM), Mm(y_mm)), false),
                (Point::new(Mm(self.page_w - MARGIN_X_MM), Mm(y_mm)), false),
            ],
            is_closed: false,
        };
        layer.add_line(line);
    }

    fn draw_section_heading(&mut self, title: &str) {
        self.cursor_y -= 4.5;
        // Orphan protection: keep section heading attached to at least ~18 mm of body content.
        self.ensure_space(18.0);
        let heading = title.to_uppercase();
        self.draw_text(
            &heading,
            MARGIN_X_MM,
            self.cursor_y,
            8.4,
            FontStyle::Bold,
            (0.22, 0.25, 0.30),
        );
        self.cursor_y -= 1.8;
        self.draw_rule(self.cursor_y, 0.65, (0.82, 0.84, 0.87));
        self.cursor_y -= 4.2;
    }

    fn draw_wrapped_paragraph(&mut self, text: &str, style: TextStyle) {
        let lines =
            self.metrics
                .wrap_lines(text, style.size_pt, style.font, self.content_width());
        for line in lines {
            self.ensure_space(style.line_height_mm + 1.0);
            self.draw_text(
                &line,
                MARGIN_X_MM,
                self.cursor_y,
                style.size_pt,
                style.font,
                style.rgb,
            );
            self.cursor_y -= style.line_height_mm;
        }
    }

    fn draw_labeled_row(
        &mut self,
        label: &str,
        value: &str,
        size_pt: f32,
        line_height_mm: f32,
        label_rgb: (f32, f32, f32),
        value_rgb: (f32, f32, f32),
    ) {
        let prefix = format!("{label}: ");
        let prefix_w = self
            .metrics
            .measure_width_mm(&prefix, size_pt, FontStyle::Bold);
        let max_w = self.content_width();

        let lines = self.metrics.wrap_lines_with_first_indent(
            value,
            size_pt,
            FontStyle::Regular,
            max_w,
            prefix_w,
        );

        self.ensure_space(line_height_mm + 1.0);
        self.draw_text(
            &prefix,
            MARGIN_X_MM,
            self.cursor_y,
            size_pt,
            FontStyle::Bold,
            label_rgb,
        );

        if lines.is_empty() {
            self.cursor_y -= line_height_mm;
            return;
        }

        for (idx, line) in lines.iter().enumerate() {
            if idx == 0 {
                if !line.is_empty() {
                    self.draw_text(
                        line,
                        MARGIN_X_MM + prefix_w,
                        self.cursor_y,
                        size_pt,
                        FontStyle::Regular,
                        value_rgb,
                    );
                }
                self.cursor_y -= line_height_mm;
            } else {
                self.ensure_space(line_height_mm + 1.0);
                self.draw_text(
                    line,
                    MARGIN_X_MM,
                    self.cursor_y,
                    size_pt,
                    FontStyle::Regular,
                    value_rgb,
                );
                self.cursor_y -= line_height_mm;
            }
        }
    }

    fn draw_bullet(&mut self, text: &str, size_pt: f32, line_height_mm: f32) {
        let bullet_x = MARGIN_X_MM + 1.5;
        let text_x = MARGIN_X_MM + 5.0;
        let max_w = self.content_width() - 5.0;
        let lines = self
            .metrics
            .wrap_lines(text, size_pt, FontStyle::Regular, max_w);
        if lines.is_empty() {
            return;
        }

        self.ensure_space(line_height_mm + 1.0);
        self.draw_text(
            "•",
            bullet_x,
            self.cursor_y,
            size_pt,
            FontStyle::Bold,
            (0.35, 0.38, 0.43),
        );

        for (idx, line) in lines.iter().enumerate() {
            if idx > 0 {
                self.ensure_space(line_height_mm + 1.0);
            }
            self.draw_text(
                line,
                text_x,
                self.cursor_y,
                size_pt,
                FontStyle::Regular,
                (0.12, 0.16, 0.22),
            );
            self.cursor_y -= line_height_mm;
        }
        self.cursor_y -= 0.7;
    }

    fn draw_left_right_row(
        &mut self,
        left: &str,
        left_style: TextStyle,
        right: &str,
        right_style: TextStyle,
    ) {
        self.ensure_space(left_style.line_height_mm + 1.5);
        let right_w = if right.is_empty() {
            0.0
        } else {
            self.metrics
                .measure_width_mm(right, right_style.size_pt, right_style.font)
        };
        let max_left_w = (self.content_width()
            - right_w
            - if right_w > 0.0 { 6.0 } else { 0.0 })
        .max(40.0);
        let left_lines =
            self.metrics
                .wrap_lines(left, left_style.size_pt, left_style.font, max_left_w);

        if let Some((first, rest)) = left_lines.split_first() {
            self.draw_text(
                first,
                MARGIN_X_MM,
                self.cursor_y,
                left_style.size_pt,
                left_style.font,
                left_style.rgb,
            );
            if !right.is_empty() {
                let right_x = (self.page_w - MARGIN_X_MM - right_w).max(MARGIN_X_MM);
                self.draw_text(
                    right,
                    right_x,
                    self.cursor_y,
                    right_style.size_pt,
                    right_style.font,
                    right_style.rgb,
                );
            }
            self.cursor_y -= left_style.line_height_mm;

            for line in rest {
                self.ensure_space(left_style.line_height_mm + 1.0);
                self.draw_text(
                    line,
                    MARGIN_X_MM,
                    self.cursor_y,
                    left_style.size_pt,
                    left_style.font,
                    left_style.rgb,
                );
                self.cursor_y -= left_style.line_height_mm;
            }
        }
    }

    fn finish(self) -> AppResult<Vec<u8>> {
        let mut buf = Vec::new();
        {
            let mut writer = BufWriter::new(&mut buf);
            self.doc
                .save(&mut writer)
                .map_err(|e| AppError::Pdf(format!("Failed writing PDF bytes: {e}")))?;
        }
        Ok(buf)
    }
}

impl PdfLayoutRenderer for ClassicEditorialPdfRenderer {
    fn meta(&self) -> CvLayoutMeta {
        CvLayoutMeta {
            id: DEFAULT_LAYOUT_ID.to_string(),
            name: "Classic Editorial".to_string(),
            description: "Clean single-column Swiss editorial layout with crisp hierarchy and ATS-friendly structure.".to_string(),
            page_size: "A4 / Letter".to_string(),
            is_custom: false,
        }
    }

    fn render(&self, cv: &CvDocument, page_size: PageSize) -> AppResult<Vec<u8>> {
        let doc_title = if cv.contact.full_name.trim().is_empty() {
            "Curriculum Vitae".to_string()
        } else {
            format!("{} - CV", cv.contact.full_name.trim())
        };

        let mut canvas = PdfCanvas::new(&doc_title, page_size)?;
        let ink_primary = (0.07, 0.09, 0.15);
        let ink_body = (0.12, 0.16, 0.22);
        let ink_secondary = (0.29, 0.33, 0.39);
        let ink_muted = (0.42, 0.45, 0.50);

        // Header: Name (wrapped safely for long names)
        let name = if cv.contact.full_name.trim().is_empty() {
            "Your Name"
        } else {
            cv.contact.full_name.trim()
        };
        canvas.draw_wrapped_paragraph(
            name,
            TextStyle {
                size_pt: 18.5,
                line_height_mm: 7.2,
                font: FontStyle::Bold,
                rgb: ink_primary,
            },
        );

        // Target Role / Headline
        let headline = if !cv.target_role.trim().is_empty() {
            cv.target_role.trim()
        } else {
            cv.contact.headline.trim()
        };
        if !headline.is_empty() {
            canvas.draw_wrapped_paragraph(
                headline,
                TextStyle {
                    size_pt: 10.2,
                    line_height_mm: 4.8,
                    font: FontStyle::Regular,
                    rgb: ink_secondary,
                },
            );
            canvas.cursor_y -= 0.6;
        }

        // Contact metadata row
        let contact_parts: Vec<&str> = [
            cv.contact.location.trim(),
            cv.contact.email.trim(),
            cv.contact.phone.trim(),
            cv.contact.website.trim(),
            cv.contact.linkedin.trim(),
            cv.contact.github.trim(),
        ]
        .into_iter()
        .filter(|s| !s.is_empty())
        .collect();

        if !contact_parts.is_empty() {
            let contact_line = contact_parts.join("  ·  ");
            canvas.draw_wrapped_paragraph(
                &contact_line,
                TextStyle {
                    size_pt: 8.6,
                    line_height_mm: 4.2,
                    font: FontStyle::Regular,
                    rgb: ink_muted,
                },
            );
        }

        canvas.cursor_y -= 1.2;
        canvas.draw_rule(canvas.cursor_y, 1.0, (0.09, 0.09, 0.11));
        canvas.cursor_y -= 3.2;

        let labels = cv.resolved_labels();

        // Professional Summary
        if !cv.summary.trim().is_empty() {
            canvas.draw_section_heading(&labels.profile);
            canvas.draw_wrapped_paragraph(
                cv.summary.trim(),
                TextStyle {
                    size_pt: 9.4,
                    line_height_mm: 4.8,
                    font: FontStyle::Regular,
                    rgb: ink_body,
                },
            );
            canvas.cursor_y -= 1.2;
        }

        // Experience
        let active_experiences: Vec<_> = cv.experiences.iter().filter(|e| e.included).collect();
        if !active_experiences.is_empty() {
            canvas.draw_section_heading(&labels.experience);
            for (idx, exp) in active_experiences.iter().enumerate() {
                if idx > 0 {
                    canvas.cursor_y -= 2.8;
                }
                canvas.ensure_space(16.0);

                let date_range = format_date_range(
                    &exp.start_date,
                    exp.end_date.as_deref(),
                    exp.current,
                    &labels.present,
                );
                canvas.draw_left_right_row(
                    &exp.role,
                    TextStyle {
                        size_pt: 9.8,
                        line_height_mm: 4.5,
                        font: FontStyle::Bold,
                        rgb: ink_primary,
                    },
                    &date_range,
                    TextStyle {
                        size_pt: 8.6,
                        line_height_mm: 4.5,
                        font: FontStyle::Regular,
                        rgb: ink_muted,
                    },
                );

                let org_line = if exp.location.trim().is_empty() {
                    exp.company.clone()
                } else {
                    format!("{}  ·  {}", exp.company, exp.location)
                };
                canvas.draw_wrapped_paragraph(
                    &org_line,
                    TextStyle {
                        size_pt: 9.0,
                        line_height_mm: 4.4,
                        font: FontStyle::Italic,
                        rgb: ink_secondary,
                    },
                );
                canvas.cursor_y -= 0.7;

                for bullet in &exp.highlights {
                    if !bullet.trim().is_empty() {
                        canvas.draw_bullet(bullet.trim(), 9.1, 4.5);
                    }
                }
            }
        }

        // Custom Sections (e.g., Open Source, Projects, Publications, Certifications)
        for section in cv.custom_sections.iter().filter(|s| s.included) {
            let active_items: Vec<_> = section.items.iter().filter(|i| i.included).collect();
            if active_items.is_empty() || section.title.trim().is_empty() {
                continue;
            }
            canvas.draw_section_heading(section.title.trim());
            for (idx, item) in active_items.iter().enumerate() {
                if idx > 0 {
                    canvas.cursor_y -= 2.6;
                }
                canvas.ensure_space(14.0);

                let date_range = format_date_range(
                    &item.start_date,
                    item.end_date.as_deref(),
                    item.current,
                    &labels.present,
                );
                canvas.draw_left_right_row(
                    &item.title,
                    TextStyle {
                        size_pt: 9.8,
                        line_height_mm: 4.5,
                        font: FontStyle::Bold,
                        rgb: ink_primary,
                    },
                    &date_range,
                    TextStyle {
                        size_pt: 8.6,
                        line_height_mm: 4.5,
                        font: FontStyle::Regular,
                        rgb: ink_muted,
                    },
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
                    canvas.draw_wrapped_paragraph(
                        &meta_parts.join("  ·  "),
                        TextStyle {
                            size_pt: 9.0,
                            line_height_mm: 4.3,
                            font: FontStyle::Italic,
                            rgb: ink_secondary,
                        },
                    );
                }
                canvas.cursor_y -= 0.6;

                for bullet in &item.highlights {
                    if !bullet.trim().is_empty() {
                        canvas.draw_bullet(bullet.trim(), 9.1, 4.5);
                    }
                }
            }
        }

        // Education
        let active_education: Vec<_> = cv.education.iter().filter(|e| e.included).collect();
        if !active_education.is_empty() {
            canvas.draw_section_heading(&labels.education);
            for (idx, edu) in active_education.iter().enumerate() {
                if idx > 0 {
                    canvas.cursor_y -= 2.4;
                }
                canvas.ensure_space(13.0);

                let degree_line = if edu.field_of_study.trim().is_empty() {
                    edu.degree.clone()
                } else {
                    format!("{}, {}", edu.degree, edu.field_of_study)
                };
                let date_range = format_date_range(
                    &edu.start_date,
                    edu.end_date.as_deref(),
                    false,
                    &labels.present,
                );

                canvas.draw_left_right_row(
                    &degree_line,
                    TextStyle {
                        size_pt: 9.8,
                        line_height_mm: 4.5,
                        font: FontStyle::Bold,
                        rgb: ink_primary,
                    },
                    &date_range,
                    TextStyle {
                        size_pt: 8.6,
                        line_height_mm: 4.5,
                        font: FontStyle::Regular,
                        rgb: ink_muted,
                    },
                );

                let mut inst_parts = vec![edu.institution.as_str()];
                if !edu.location.trim().is_empty() {
                    inst_parts.push(edu.location.trim());
                }
                if !edu.honors.trim().is_empty() {
                    inst_parts.push(edu.honors.trim());
                }
                canvas.draw_wrapped_paragraph(
                    &inst_parts.join("  ·  "),
                    TextStyle {
                        size_pt: 9.0,
                        line_height_mm: 4.3,
                        font: FontStyle::Italic,
                        rgb: ink_secondary,
                    },
                );

                for bullet in &edu.highlights {
                    if !bullet.trim().is_empty() {
                        canvas.draw_bullet(bullet.trim(), 9.0, 4.4);
                    }
                }
            }
        }

        // Skills (grouped by category in insertion order with bold category labels matching preview)
        let active_skills: Vec<_> = cv.skills.iter().filter(|s| s.included).collect();
        if !active_skills.is_empty() {
            canvas.draw_section_heading(&labels.skills);
            let mut grouped: Vec<(String, Vec<String>)> = Vec::new();
            for skill in active_skills {
                let cat = if skill.category.trim().is_empty() {
                    labels.core_skills.clone()
                } else {
                    skill.category.trim().to_string()
                };
                if let Some((_, list)) = grouped.iter_mut().find(|(c, _)| c == &cat) {
                    list.push(skill.name.clone());
                } else {
                    grouped.push((cat, vec![skill.name.clone()]));
                }
            }

            for (category, names) in grouped {
                canvas.draw_labeled_row(
                    &category,
                    &names.join(", "),
                    9.1,
                    4.6,
                    ink_primary,
                    ink_body,
                );
            }
            canvas.cursor_y -= 1.0;
        }

        // Languages
        let active_languages: Vec<_> = cv.languages.iter().filter(|l| l.included).collect();
        if !active_languages.is_empty() {
            canvas.draw_section_heading(&labels.languages);
            let formatted: Vec<String> = active_languages
                .iter()
                .map(|l| {
                    if l.proficiency.trim().is_empty() {
                        l.name.clone()
                    } else {
                        format!("{} ({})", l.name, l.proficiency)
                    }
                })
                .collect();
            canvas.draw_wrapped_paragraph(
                &formatted.join("   ·   "),
                TextStyle {
                    size_pt: 9.1,
                    line_height_mm: 4.5,
                    font: FontStyle::Regular,
                    rgb: ink_body,
                },
            );
        }

        canvas.finish()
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

    #[test]
    fn renders_valid_pdf_bytes_with_embedded_fonts() {
        let cv = CvDocument {
            contact: ContactInfo {
                full_name: "Maren Lindqvist".into(),
                headline: "Senior Product Engineer".into(),
                email: "maren@example.com".into(),
                phone: "+46 70 123 4567".into(),
                location: "Stockholm, Sweden".into(),
                website: "maren.dev".into(),
                linkedin: "linkedin.com/in/maren".into(),
                github: "github.com/maren".into(),
            },
            target_role: "Senior Frontend & Desktop Engineer".into(),
            summary: "Product-focused software engineer building accessible, fast, local-first desktop and web applications with deep attention to typographic craftsmanship and reliable engineering practices.".into(),
            experiences: vec![TailoredExperience {
                source_id: "exp-1".into(),
                role: "Senior Software Engineer".into(),
                company: "Nordic Studio".into(),
                location: "Stockholm".into(),
                start_date: "2022-03".into(),
                end_date: None,
                current: true,
                highlights: vec![
                    "Architected a local-first Tauri desktop workflow used by 12,000+ daily users across macOS, Windows, and Linux with zero cloud lock-in.".into(),
                    "Improved keyboard accessibility to WCAG 2.1 AA across all views, forms, modals, and interactive dropdown menus.".into(),
                ],
                included: true,
            }],
            education: vec![TailoredEducation {
                source_id: "edu-1".into(),
                degree: "MSc".into(),
                field_of_study: "Human-Computer Interaction".into(),
                institution: "KTH Royal Institute of Technology".into(),
                location: "Stockholm".into(),
                start_date: "2017".into(),
                end_date: Some("2022".into()),
                honors: "With Distinction".into(),
                highlights: vec![],
                included: true,
            }],
            skills: vec![
                TailoredSkill {
                    source_id: "sk-1".into(),
                    name: "TypeScript".into(),
                    category: "Languages".into(),
                    included: true,
                },
                TailoredSkill {
                    source_id: "sk-2".into(),
                    name: "Rust".into(),
                    category: "Languages".into(),
                    included: true,
                },
                TailoredSkill {
                    source_id: "sk-3".into(),
                    name: "SQLite".into(),
                    category: "Languages".into(),
                    included: true,
                },
            ],
            languages: vec![
                TailoredLanguage {
                    source_id: "l-1".into(),
                    name: "Swedish".into(),
                    proficiency: "Native".into(),
                    included: true,
                },
                TailoredLanguage {
                    source_id: "l-2".into(),
                    name: "English".into(),
                    proficiency: "Fluent".into(),
                    included: true,
                },
            ],
            custom_sections: vec![crate::domain::cv::TailoredCustomSection {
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
                        "Built a local-first AI CV tailoring desktop app in Rust, Tauri, and React.".into(),
                    ],
                    included: true,
                }],
                included: true,
            }],
            language: None,
            labels: None,
        };

        let renderer = ClassicEditorialPdfRenderer::new();
        let bytes = renderer.render(&cv, PageSize::A4).unwrap();
        assert!(bytes.starts_with(b"%PDF-1."));
        assert!(bytes.len() > 2000, "Generated PDF should include embedded font and content");
    }
}
