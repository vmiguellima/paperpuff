use ab_glyph::{Font, FontRef};

pub const REGULAR_TTF: &[u8] = include_bytes!("../../assets/fonts/LiberationSans-Regular.ttf");
pub const BOLD_TTF: &[u8] = include_bytes!("../../assets/fonts/LiberationSans-Bold.ttf");
pub const ITALIC_TTF: &[u8] = include_bytes!("../../assets/fonts/LiberationSans-Italic.ttf");

const MM_PER_PT: f32 = 25.4 / 72.0;

#[derive(Debug, Clone, Copy)]
pub enum FontStyle {
    Regular,
    Bold,
    Italic,
}

/// Accurate TrueType PDF font metrics wrapper for word wrapping and right-alignment.
///
/// Uses `h_advance_unscaled / units_per_em * font_size_pt` (matching ISO 32000 PDF font scaling
/// and `printpdf`'s `/W` width table without kerning) instead of `ab_glyph::PxScale` (which scales
/// by `ascent - descent` and under-measures PDF widths by ~12–15%).
pub struct FontMetrics {
    regular: FontRef<'static>,
    bold: FontRef<'static>,
    italic: FontRef<'static>,
}

impl FontMetrics {
    pub fn load() -> Self {
        Self {
            regular: FontRef::try_from_slice(REGULAR_TTF)
                .expect("Bundled LiberationSans-Regular.ttf must be valid"),
            bold: FontRef::try_from_slice(BOLD_TTF)
                .expect("Bundled LiberationSans-Bold.ttf must be valid"),
            italic: FontRef::try_from_slice(ITALIC_TTF)
                .expect("Bundled LiberationSans-Italic.ttf must be valid"),
        }
    }

    fn font(&self, style: FontStyle) -> &FontRef<'static> {
        match style {
            FontStyle::Regular => &self.regular,
            FontStyle::Bold => &self.bold,
            FontStyle::Italic => &self.italic,
        }
    }

    /// Measure the exact PDF rendered width of `text` in millimeters at `font_size_pt`.
    pub fn measure_width_mm(&self, text: &str, font_size_pt: f32, style: FontStyle) -> f32 {
        let font = self.font(style);
        let units_per_em = font.units_per_em().unwrap_or(2048.0);
        let scale = font_size_pt / units_per_em;
        let mut width_pt = 0.0_f32;

        for ch in text.chars() {
            let glyph_id = font.glyph_id(ch);
            width_pt += font.h_advance_unscaled(glyph_id) * scale;
        }

        width_pt * MM_PER_PT
    }

    /// Word-wrap `text` to fit strictly within `max_width_mm`, preserving explicit line breaks.
    pub fn wrap_lines(
        &self,
        text: &str,
        font_size_pt: f32,
        style: FontStyle,
        max_width_mm: f32,
    ) -> Vec<String> {
        self.wrap_lines_with_first_indent(text, font_size_pt, style, max_width_mm, 0.0)
    }

    /// Word-wrap `text` where the first line has a reduced available width (`max_width_mm - first_line_indent_mm`),
    /// useful for inline bold prefixes such as `Category: Skill 1, Skill 2`.
    pub fn wrap_lines_with_first_indent(
        &self,
        text: &str,
        font_size_pt: f32,
        style: FontStyle,
        max_width_mm: f32,
        first_line_indent_mm: f32,
    ) -> Vec<String> {
        let mut out = Vec::new();
        // Tiny 1% safety cushion to account for viewer-specific subpixel rounding.
        let safe_full_w = (max_width_mm * 0.99).max(10.0);
        let safe_first_w = ((max_width_mm - first_line_indent_mm) * 0.99).max(10.0);

        for paragraph in text.split('\n') {
            let trimmed = paragraph.trim();
            if trimmed.is_empty() {
                continue;
            }

            let mut current = String::new();
            let mut is_first_line = out.is_empty();

            for word in trimmed.split_whitespace() {
                let limit = if is_first_line {
                    safe_first_w
                } else {
                    safe_full_w
                };

                if current.is_empty() {
                    if self.measure_width_mm(word, font_size_pt, style) <= limit {
                        current.push_str(word);
                    } else if is_first_line && first_line_indent_mm > 0.0 {
                        // Move long first word onto the next full-width line if it fits there.
                        out.push(String::new());
                        is_first_line = false;
                        if self.measure_width_mm(word, font_size_pt, style) <= safe_full_w {
                            current.push_str(word);
                        } else {
                            let pieces =
                                self.break_long_token(word, font_size_pt, style, safe_full_w);
                            if let Some((last, head)) = pieces.split_last() {
                                out.extend(head.iter().cloned());
                                current.push_str(last);
                            }
                        }
                    } else {
                        let pieces = self.break_long_token(word, font_size_pt, style, limit);
                        if let Some((last, head)) = pieces.split_last() {
                            out.extend(head.iter().cloned());
                            is_first_line = false;
                            current.push_str(last);
                        }
                    }
                } else {
                    let candidate = format!("{current} {word}");
                    if self.measure_width_mm(&candidate, font_size_pt, style) <= limit {
                        current = candidate;
                    } else {
                        out.push(current);
                        is_first_line = false;
                        current = String::new();
                        if self.measure_width_mm(word, font_size_pt, style) <= safe_full_w {
                            current.push_str(word);
                        } else {
                            let pieces =
                                self.break_long_token(word, font_size_pt, style, safe_full_w);
                            if let Some((last, head)) = pieces.split_last() {
                                out.extend(head.iter().cloned());
                                current.push_str(last);
                            }
                        }
                    }
                }
            }

            if !current.is_empty() {
                out.push(current);
            }
        }

        out
    }

    fn break_long_token(
        &self,
        token: &str,
        font_size_pt: f32,
        style: FontStyle,
        max_width_mm: f32,
    ) -> Vec<String> {
        let mut chunks = Vec::new();
        let mut current = String::new();

        for ch in token.chars() {
            let mut candidate = current.clone();
            candidate.push(ch);
            if !current.is_empty()
                && self.measure_width_mm(&candidate, font_size_pt, style) > max_width_mm
            {
                chunks.push(current);
                current = ch.to_string();
            } else {
                current = candidate;
            }
        }
        if !current.is_empty() {
            chunks.push(current);
        }
        chunks
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn measures_pdf_em_width_accurately_and_never_exceeds_max_width() {
        let metrics = FontMetrics::load();

        // Liberation Sans 'M' has unscaled advance 1706 at 2048 upem -> 0.8330 em.
        // At 10 pt, 10 'M's = 8.330078 pt * 10 = 83.30078 pt = 29.3867 mm.
        let ten_ms = metrics.measure_width_mm("MMMMMMMMMM", 10.0, FontStyle::Regular);
        assert!(
            (ten_ms - 29.39).abs() < 0.2,
            "Expected ~29.39 mm for 10 M's at 10pt, got {ten_ms} mm"
        );

        let long_text = "Architected a local-first encrypted desktop workflow in Rust and TypeScript serving 12,000+ daily engineers across macOS, Windows, and Linux while maintaining strict WCAG 2.1 AA accessibility compliance and sub-50ms query latency.";
        let max_w = 174.0;
        let lines = metrics.wrap_lines(long_text, 9.4, FontStyle::Regular, max_w);
        assert!(lines.len() >= 2);
        for line in &lines {
            let w = metrics.measure_width_mm(line, 9.4, FontStyle::Regular);
            assert!(
                w <= max_w,
                "Wrapped line exceeded {max_w} mm: '{line}' measured {w} mm"
            );
        }
    }
}
