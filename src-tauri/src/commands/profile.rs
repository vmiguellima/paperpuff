use std::sync::Arc;

use tauri::{AppHandle, Emitter, State};

use crate::commands::general_cv::CV_TRANSLATION_PROGRESS_EVENT;
use crate::domain::cv::CvLabels;
use crate::domain::profile::{
    ProfileRecord, ProfileRecordInput, TranslatedProfileResult, UserProfile,
};
use crate::error::AppResult;
use crate::parser::cv_file::ParsedCvFile;
use crate::services::profile_service::ExtractedProfilePreview;
use crate::services::{profile_service, AppServices};

#[tauri::command]
pub fn get_profile(services: State<'_, AppServices>) -> AppResult<UserProfile> {
    profile_service::get_profile(&services)
}

#[tauri::command]
pub fn save_profile(
    services: State<'_, AppServices>,
    profile: UserProfile,
) -> AppResult<UserProfile> {
    profile_service::save_profile(&services, profile)
}

#[tauri::command]
pub fn list_profiles(services: State<'_, AppServices>) -> AppResult<Vec<ProfileRecord>> {
    profile_service::list_profiles(&services)
}

#[tauri::command]
pub fn save_profile_version(
    services: State<'_, AppServices>,
    input: ProfileRecordInput,
) -> AppResult<ProfileRecord> {
    profile_service::save_profile_version(&services, input)
}

#[tauri::command]
pub fn delete_profile_version(services: State<'_, AppServices>, id: String) -> AppResult<()> {
    profile_service::delete_profile_version(&services, &id)
}

#[tauri::command]
pub async fn translate_profile(
    app: AppHandle,
    services: State<'_, AppServices>,
    profile: UserProfile,
    target_language: String,
    target_language_code: Option<String>,
    suggested_labels: Option<CvLabels>,
    provider_id: Option<String>,
) -> AppResult<TranslatedProfileResult> {
    let app_handle = app.clone();
    let on_progress: crate::ai::provider::TranslationProgressCallback =
        Arc::new(move |progress| {
            let _ = app_handle.emit(CV_TRANSLATION_PROGRESS_EVENT, progress);
        });

    profile_service::translate_profile(
        &services,
        profile,
        target_language,
        target_language_code,
        suggested_labels,
        provider_id,
        Some(on_progress),
    )
    .await
}

#[tauri::command]
pub fn parse_cv_file_path(path: String) -> AppResult<ParsedCvFile> {
    profile_service::parse_cv_file_path(&path)
}

#[tauri::command]
pub fn parse_cv_file_bytes(file_name: String, bytes: Vec<u8>) -> AppResult<ParsedCvFile> {
    profile_service::parse_cv_file_bytes(&file_name, &bytes)
}

#[tauri::command]
pub async fn extract_profile_from_cv_text(
    services: State<'_, AppServices>,
    raw_text: String,
    file_name: Option<String>,
    provider_id: Option<String>,
) -> AppResult<ExtractedProfilePreview> {
    profile_service::extract_profile_from_text(&services, raw_text, file_name, provider_id).await
}
