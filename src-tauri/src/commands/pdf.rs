use tauri::State;

use crate::domain::cv::{CvDocument, CvLayoutMeta};
use crate::domain::settings::PageSize;
use crate::error::AppResult;
use crate::services::{application_service, AppServices};

#[tauri::command]
pub fn list_cv_layouts(services: State<'_, AppServices>) -> AppResult<Vec<CvLayoutMeta>> {
    application_service::list_cv_layouts(&services)
}

#[tauri::command]
pub fn export_cv_pdf(
    services: State<'_, AppServices>,
    cv: CvDocument,
    layout_id: String,
    page_size: PageSize,
    output_path: String,
) -> AppResult<String> {
    application_service::export_cv_to_pdf_file(&services, &cv, &layout_id, page_size, &output_path)
}
