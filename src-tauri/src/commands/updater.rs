use tauri::ipc::Channel;
use tauri::AppHandle;

use crate::domain::updater::{
    AppVersionInfo, UpdateCheckResult, UpdateDownloadEvent, UpdateOpenTarget,
};
use crate::error::AppResult;
use crate::services::updater_service;

#[tauri::command]
pub fn get_app_version_info(app: AppHandle) -> AppVersionInfo {
    updater_service::get_app_version_info(&app)
}

#[tauri::command]
pub async fn check_for_updates(app: AppHandle) -> UpdateCheckResult {
    updater_service::check_for_updates(&app).await
}

#[tauri::command]
pub async fn install_available_update(
    app: AppHandle,
    on_event: Channel<UpdateDownloadEvent>,
) -> AppResult<()> {
    updater_service::install_available_update(&app, on_event).await
}

#[tauri::command]
pub fn restart_to_apply_update(app: AppHandle) {
    updater_service::restart_to_apply_update(&app);
}

#[tauri::command]
pub fn open_update_link(app: AppHandle, target: UpdateOpenTarget) -> AppResult<()> {
    updater_service::open_update_link(&app, target)
}
