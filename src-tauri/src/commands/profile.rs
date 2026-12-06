use tauri::State;

use crate::domain::profile::UserProfile;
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
