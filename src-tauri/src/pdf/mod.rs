pub mod classic_editorial;
pub mod fonts;
pub mod registry;

use crate::domain::cv::{CvDocument, CvLayoutMeta};
use crate::domain::settings::PageSize;
use crate::error::AppResult;

/// Extensible PDF layout renderer contract.
/// Implement this trait and register it in `PdfLayoutRegistry` to add a new CV PDF layout.
pub trait PdfLayoutRenderer: Send + Sync {
    fn meta(&self) -> CvLayoutMeta;
    fn render(&self, doc: &CvDocument, page_size: PageSize) -> AppResult<Vec<u8>>;
}
