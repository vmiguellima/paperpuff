use std::io::{BufWriter, Cursor};

use printpdf::path::{PaintMode, WindingOrder};
use printpdf::{
    Color, IndirectFontRef, Line, Mm, PdfDocument, PdfDocumentReference, PdfLayerIndex,
    PdfPageIndex, Point, Polygon, Rgb,
};

use crate::domain::settings::PageSize;
use crate::error::{AppError, AppResult};
use crate::pdf::fonts::{
    FontMetrics, FontStyle, PdfFontFamily, SANS_BOLD_TTF, SANS_ITALIC_TTF, SANS_REGULAR_TTF,
    SERIF_BOLD_TTF, SERIF_ITALIC_TTF, SERIF_REGULAR_TTF,
};

/// Optional per-page background chrome drawn immediately whenever a page is created
/// (for example, a tinted sidebar band and hairline divider in two-column layouts).
#[derive(Debug, Clone, Copy)]
pub struct PageBackdropChrome {
    pub sidebar_x_mm: f32,
    pub sidebar_w_mm: f32,
    pub sidebar_fill_rgb: (f32, f32, f32),
    pub divider_x_mm: f32,
    pub divider_rgb: (f32, f32, f32),
}

/// Low-level multi-page PDF drawing canvas supporting both Sans and Serif bundled fonts,
/// arbitrary rectangular column boxes, vector rules, filled shapes, and accurate TrueType wrapping.
pub struct StyledPdfCanvas {
    doc: PdfDocumentReference,
    pub page_w: f32,
    pub page_h: f32,
    pages: Vec<(PdfPageIndex, PdfLayerIndex)>,
    backdrop: Option<PageBackdropChrome>,
    sans_regular: IndirectFontRef,
    sans_bold: IndirectFontRef,
    sans_italic: IndirectFontRef,
    serif_regular: IndirectFontRef,
    serif_bold: IndirectFontRef,
    serif_italic: IndirectFontRef,
    pub metrics: FontMetrics,
}

impl StyledPdfCanvas {
    pub fn new(
        title: &str,
        page_size: PageSize,
        backdrop: Option<PageBackdropChrome>,
    ) -> AppResult<Self> {
        let (page_w, page_h) = match page_size {
            PageSize::A4 => (210.0_f32, 297.0_f32),
            PageSize::Letter => (215.9_f32, 279.4_f32),
        };

        let (doc, page, layer) = PdfDocument::new(title, Mm(page_w), Mm(page_h), "Layer 1");

        let sans_regular = doc
            .add_external_font(Cursor::new(SANS_REGULAR_TTF))
            .map_err(|e| AppError::Pdf(format!("Failed to embed sans regular font: {e}")))?;
        let sans_bold = doc
            .add_external_font(Cursor::new(SANS_BOLD_TTF))
            .map_err(|e| AppError::Pdf(format!("Failed to embed sans bold font: {e}")))?;
        let sans_italic = doc
            .add_external_font(Cursor::new(SANS_ITALIC_TTF))
            .map_err(|e| AppError::Pdf(format!("Failed to embed sans italic font: {e}")))?;
        let serif_regular = doc
            .add_external_font(Cursor::new(SERIF_REGULAR_TTF))
            .map_err(|e| AppError::Pdf(format!("Failed to embed serif regular font: {e}")))?;
        let serif_bold = doc
            .add_external_font(Cursor::new(SERIF_BOLD_TTF))
            .map_err(|e| AppError::Pdf(format!("Failed to embed serif bold font: {e}")))?;
        let serif_italic = doc
            .add_external_font(Cursor::new(SERIF_ITALIC_TTF))
            .map_err(|e| AppError::Pdf(format!("Failed to embed serif italic font: {e}")))?;

        let canvas = Self {
            doc,
            page_w,
            page_h,
            pages: vec![(page, layer)],
            backdrop,
            sans_regular,
            sans_bold,
            sans_italic,
            serif_regular,
            serif_bold,
            serif_italic,
            metrics: FontMetrics::load(),
        };

        canvas.paint_backdrop_on_page(0);
        Ok(canvas)
    }

    /// Ensures page at `page_idx` exists (creating any needed pages with backdrop chrome).
    pub fn ensure_page(&mut self, page_idx: usize) {
        while self.pages.len() <= page_idx {
            let (page, layer) =
                self.doc
                    .add_page(Mm(self.page_w), Mm(self.page_h), "Layer 1");
            self.pages.push((page, layer));
            let new_idx = self.pages.len() - 1;
            self.paint_backdrop_on_page(new_idx);
        }
    }

    fn paint_backdrop_on_page(&self, page_idx: usize) {
        if let Some(chrome) = self.backdrop {
            self.draw_filled_rect(
                page_idx,
                chrome.sidebar_x_mm,
                0.0,
                chrome.sidebar_w_mm,
                self.page_h,
                chrome.sidebar_fill_rgb,
            );
            self.draw_line(
                page_idx,
                chrome.divider_x_mm,
                0.0,
                chrome.divider_x_mm,
                self.page_h,
                0.6,
                chrome.divider_rgb,
            );
        }
    }

    fn font_ref(&self, family: PdfFontFamily, style: FontStyle) -> &IndirectFontRef {
        match (family, style) {
            (PdfFontFamily::Sans, FontStyle::Regular) => &self.sans_regular,
            (PdfFontFamily::Sans, FontStyle::Bold) => &self.sans_bold,
            (PdfFontFamily::Sans, FontStyle::Italic) => &self.sans_italic,
            (PdfFontFamily::Serif, FontStyle::Regular) => &self.serif_regular,
            (PdfFontFamily::Serif, FontStyle::Bold) => &self.serif_bold,
            (PdfFontFamily::Serif, FontStyle::Italic) => &self.serif_italic,
        }
    }

    #[allow(clippy::too_many_arguments)]
    pub fn draw_text(
        &self,
        page_idx: usize,
        text: &str,
        x_mm: f32,
        y_mm: f32,
        size_pt: f32,
        family: PdfFontFamily,
        style: FontStyle,
        rgb: (f32, f32, f32),
    ) {
        let (page, layer_idx) = self.pages[page_idx];
        let layer = self.doc.get_page(page).get_layer(layer_idx);
        layer.set_fill_color(Color::Rgb(Rgb::new(rgb.0, rgb.1, rgb.2, None)));
        layer.use_text(text, size_pt, Mm(x_mm), Mm(y_mm), self.font_ref(family, style));
    }

    #[allow(clippy::too_many_arguments)]
    pub fn draw_line(
        &self,
        page_idx: usize,
        x1_mm: f32,
        y1_mm: f32,
        x2_mm: f32,
        y2_mm: f32,
        thickness_pt: f32,
        rgb: (f32, f32, f32),
    ) {
        let (page, layer_idx) = self.pages[page_idx];
        let layer = self.doc.get_page(page).get_layer(layer_idx);
        layer.set_outline_color(Color::Rgb(Rgb::new(rgb.0, rgb.1, rgb.2, None)));
        layer.set_outline_thickness(thickness_pt);
        let line = Line {
            points: vec![
                (Point::new(Mm(x1_mm), Mm(y1_mm)), false),
                (Point::new(Mm(x2_mm), Mm(y2_mm)), false),
            ],
            is_closed: false,
        };
        layer.add_line(line);
    }

    pub fn draw_filled_rect(
        &self,
        page_idx: usize,
        x_mm: f32,
        y_bottom_mm: f32,
        w_mm: f32,
        h_mm: f32,
        rgb: (f32, f32, f32),
    ) {
        let (page, layer_idx) = self.pages[page_idx];
        let layer = self.doc.get_page(page).get_layer(layer_idx);
        layer.set_fill_color(Color::Rgb(Rgb::new(rgb.0, rgb.1, rgb.2, None)));
        let rect = Polygon {
            rings: vec![vec![
                (Point::new(Mm(x_mm), Mm(y_bottom_mm)), false),
                (Point::new(Mm(x_mm + w_mm), Mm(y_bottom_mm)), false),
                (Point::new(Mm(x_mm + w_mm), Mm(y_bottom_mm + h_mm)), false),
                (Point::new(Mm(x_mm), Mm(y_bottom_mm + h_mm)), false),
            ]],
            mode: PaintMode::Fill,
            winding_order: WindingOrder::NonZero,
        };
        layer.add_polygon(rect);
    }

    pub fn finish(self) -> AppResult<Vec<u8>> {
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
