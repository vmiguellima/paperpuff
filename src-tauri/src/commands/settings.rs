use tauri::State;

use crate::domain::settings::{
    ApiKeyStatus, AppSettings, OAuthAccountStatus, OAuthModelOption, OAuthSignInResult,
    OAuthSignOutResult, ProviderMetadata, SecurityStatus,
};
use crate::error::AppResult;
use crate::services::{oauth_service, settings_service, AppServices};

#[tauri::command]
pub fn get_settings(services: State<'_, AppServices>) -> AppResult<AppSettings> {
    settings_service::get_settings(&services)
}

#[tauri::command]
pub fn save_settings(
    services: State<'_, AppServices>,
    settings: AppSettings,
) -> AppResult<AppSettings> {
    settings_service::save_settings(&services, settings)
}

#[tauri::command]
pub fn list_providers(services: State<'_, AppServices>) -> Vec<ProviderMetadata> {
    settings_service::list_providers(&services)
}

#[tauri::command]
pub fn list_api_key_statuses(services: State<'_, AppServices>) -> Vec<ApiKeyStatus> {
    settings_service::list_api_key_statuses(&services)
}

#[tauri::command]
pub fn set_provider_api_key(
    services: State<'_, AppServices>,
    provider_id: String,
    api_key: String,
) -> AppResult<ApiKeyStatus> {
    settings_service::set_provider_api_key(&services, &provider_id, &api_key)
}

#[tauri::command]
pub fn delete_provider_api_key(
    services: State<'_, AppServices>,
    provider_id: String,
) -> AppResult<ApiKeyStatus> {
    settings_service::delete_provider_api_key(&services, &provider_id)
}

#[tauri::command]
pub fn list_oauth_statuses(services: State<'_, AppServices>) -> Vec<OAuthAccountStatus> {
    oauth_service::list_oauth_statuses(&services)
}

#[tauri::command]
pub async fn start_oauth_sign_in(
    services: State<'_, AppServices>,
    provider_id: String,
    force_consent: Option<bool>,
) -> AppResult<OAuthSignInResult> {
    oauth_service::start_oauth_sign_in(&services, &provider_id, force_consent.unwrap_or(false))
        .await
}

#[tauri::command]
pub async fn cancel_oauth_sign_in(
    services: State<'_, AppServices>,
    provider_id: String,
) -> AppResult<()> {
    oauth_service::cancel_oauth_sign_in(&services, &provider_id).await
}

#[tauri::command]
pub async fn sign_out_oauth(
    services: State<'_, AppServices>,
    provider_id: String,
) -> AppResult<OAuthSignOutResult> {
    oauth_service::sign_out_oauth(&services, &provider_id).await
}

#[tauri::command]
pub async fn list_oauth_models(
    services: State<'_, AppServices>,
    provider_id: String,
) -> AppResult<Vec<OAuthModelOption>> {
    oauth_service::list_oauth_models(&services, &provider_id).await
}

#[tauri::command]
pub fn open_oauth_manage_usage(
    services: State<'_, AppServices>,
    provider_id: String,
) -> AppResult<()> {
    oauth_service::open_oauth_manage_usage(&services, &provider_id)
}

#[tauri::command]
pub fn get_security_status(services: State<'_, AppServices>) -> SecurityStatus {
    settings_service::get_security_status(&services)
}
