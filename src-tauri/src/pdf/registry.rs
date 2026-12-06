use std::collections::HashMap;
use std::sync::Arc;

use crate::domain::cv::{CvDocument, CvLayoutMeta, DEFAULT_LAYOUT_ID};
use crate::domain::settings::PageSize;
use crate::domain::template::CvTemplateStyle;
use crate::error::{AppError, AppResult};
use crate::pdf::classic_editorial::ClassicEditorialPdfRenderer;
use crate::pdf::modern_executive::ModernExecutivePdfRenderer;
use crate::pdf::styled_renderer::render_styled_cv_pdf;
use crate::pdf::PdfLayoutRenderer;

/// Central registry for built-in CV PDF layouts plus declarative custom-style rendering.
pub struct PdfLayoutRegistry {
    order: Vec<String>,
    renderers: HashMap<String, Arc<dyn PdfLayoutRenderer>>,
}

impl PdfLayoutRegistry {
    pub fn with_defaults() -> Self {
        let mut registry = Self {
            order: Vec::new(),
            renderers: HashMap::new(),
        };
        registry.register(Arc::new(ClassicEditorialPdfRenderer::new()));
        registry.register(Arc::new(ModernExecutivePdfRenderer::new()));
        registry
    }

    pub fn register(&mut self, renderer: Arc<dyn PdfLayoutRenderer>) {
        let id = renderer.meta().id;
        if !self.renderers.contains_key(&id) {
            self.order.push(id.clone());
        }
        self.renderers.insert(id, renderer);
    }

    pub fn contains(&self, layout_id: &str) -> bool {
        self.renderers.contains_key(layout_id)
    }

    pub fn list_layouts(&self) -> Vec<CvLayoutMeta> {
        self.order
            .iter()
            .filter_map(|id| self.renderers.get(id))
            .map(|r| r.meta())
            .collect()
    }

    pub fn render_pdf(
        &self,
        layout_id: &str,
        doc: &CvDocument,
        page_size: PageSize,
    ) -> AppResult<Vec<u8>> {
        let renderer = self
            .renderers
            .get(layout_id)
            .or_else(|| self.renderers.get(DEFAULT_LAYOUT_ID))
            .ok_or_else(|| AppError::Pdf(format!("Unknown CV layout '{layout_id}'.")))?;

        renderer.render(doc, page_size)
    }

    pub fn render_custom_style(
        &self,
        style: &CvTemplateStyle,
        doc: &CvDocument,
        page_size: PageSize,
    ) -> AppResult<Vec<u8>> {
        render_styled_cv_pdf(style, doc, page_size)
    }
}
