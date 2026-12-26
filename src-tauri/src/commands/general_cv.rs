use std::sync::Arc;

use tauri::{AppHandle, Emitter, State};

use crate::domain::cv::{
    CvDocument, CvLabels, GeneralCvInput, GeneralCvRecord, TranslatedCvResult,
};
use crate::error::AppResult;
use crate::services::{general_cv_service, AppServices};

pub const CV_TRANSLATION_PROGRESS_EVENT: &str = "cv-translation-progress";

#[tauri::command]
pub fn list_general_cvs(services: State<'_, AppServices>) -> AppResult<Vec<GeneralCvRecord>> {
    general_cv_service::list_general_cvs(&services)
}

#[tauri::command]
pub fn save_general_cv(
    services: State<'_, AppServices>,
    input: GeneralCvInput,
) -> AppResult<GeneralCvRecord> {
    general_cv_service::save_general_cv(&services, input)
}

#[tauri::command]
pub fn delete_general_cv(services: State<'_, AppServices>, id: String) -> AppResult<()> {
    general_cv_service::delete_general_cv(&services, &id)
}

#[tauri::command]
pub async fn translate_cv_document(
    app: AppHandle,
    services: State<'_, AppServices>,
    document: CvDocument,
    target_language: String,
    target_language_code: Option<String>,
    suggested_labels: Option<CvLabels>,
    provider_id: Option<String>,
) -> AppResult<TranslatedCvResult> {
    let app_handle = app.clone();
    let on_progress: crate::ai::provider::TranslationProgressCallback =
        Arc::new(move |progress| {
            let _ = app_handle.emit(CV_TRANSLATION_PROGRESS_EVENT, progress);
        });

    general_cv_service::translate_cv_document(
        &services,
        document,
        target_language,
        target_language_code,
        suggested_labels,
        provider_id,
        Some(on_progress),
    )
    .await
}
