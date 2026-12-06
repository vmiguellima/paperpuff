use crate::domain::cv::{CvDocument, CvLayoutMeta};
use crate::domain::settings::PageSize;
use crate::domain::template::{modern_executive_style, MODERN_EXECUTIVE_LAYOUT_ID};
use crate::error::AppResult;
use crate::pdf::styled_renderer::render_styled_cv_pdf;
use crate::pdf::PdfLayoutRenderer;

/// Second built-in CV template: a refined two-column architectural layout with a structured
/// left sidebar (contact, categorized skills, languages) and crisp editorial main column.
pub struct ModernExecutivePdfRenderer;

impl ModernExecutivePdfRenderer {
    pub fn new() -> Self {
        Self
    }
}

impl Default for ModernExecutivePdfRenderer {
    fn default() -> Self {
        Self::new()
    }
}

impl PdfLayoutRenderer for ModernExecutivePdfRenderer {
    fn meta(&self) -> CvLayoutMeta {
        CvLayoutMeta {
            id: MODERN_EXECUTIVE_LAYOUT_ID.to_string(),
            name: "Modern Executive".to_string(),
            description: "Refined two-column architectural layout with a structured sidebar for contact, skills, and languages.".to_string(),
            page_size: "A4 / Letter".to_string(),
            is_custom: false,
        }
    }

    fn render(&self, doc: &CvDocument, page_size: PageSize) -> AppResult<Vec<u8>> {
        render_styled_cv_pdf(&modern_executive_style(), doc, page_size)
    }
}
