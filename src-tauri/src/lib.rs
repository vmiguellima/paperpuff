pub mod ai;
pub mod auth;
pub mod commands;
pub mod domain;
pub mod error;
pub mod parser;
pub mod pdf;
pub mod scraper;
pub mod security;
pub mod services;
pub mod storage;

use std::sync::Arc;

use tauri::Manager;

use crate::ai::registry::ProviderRegistry;
use crate::auth::registry::OAuthProviderRegistry;
use crate::pdf::registry::PdfLayoutRegistry;
use crate::security::secrets::{OsKeyringSecretStore, SecretStore};
use crate::services::AppServices;
use crate::storage::repository::StorageRepository;
use crate::storage::sqlite::SqliteRepository;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let app_data_dir = app
                .path()
                .app_data_dir()
                .map_err(|e| format!("Failed to resolve app data directory: {e}"))?;

            let db_path = app_data_dir.join("paperpuff.db");
            let secret_store: Arc<dyn SecretStore> = Arc::new(OsKeyringSecretStore::new());
            let storage: Arc<dyn StorageRepository> =
                Arc::new(SqliteRepository::open(db_path, &secret_store)?);
            let providers = Arc::new(ProviderRegistry::with_defaults());
            let oauth_providers = Arc::new(OAuthProviderRegistry::with_defaults());
            let pdf_layouts = Arc::new(PdfLayoutRegistry::with_defaults());

            app.manage(AppServices::new(
                storage,
                secret_store,
                providers,
                oauth_providers,
                pdf_layouts,
            ));

            #[cfg(not(any(target_os = "android", target_os = "ios")))]
            {
                let mut updater_builder = tauri_plugin_updater::Builder::new();
                if let Some(pubkey) = services::updater_service::compile_time_updater_pubkey() {
                    updater_builder = updater_builder.pubkey(pubkey);
                }
                app.handle().plugin(updater_builder.build())?;
            }
            app.manage(services::updater_service::UpdaterRuntimeState::default());

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::profile::get_profile,
            commands::profile::save_profile,
            commands::profile::list_profiles,
            commands::profile::save_profile_version,
            commands::profile::delete_profile_version,
            commands::profile::translate_profile,
            commands::profile::parse_cv_file_path,
            commands::profile::parse_cv_file_bytes,
            commands::profile::extract_profile_from_cv_text,
            commands::applications::list_applications,
            commands::applications::get_application,
            commands::applications::update_application_status,
            commands::applications::update_application_cv,
            commands::applications::update_application_details,
            commands::applications::delete_application,
            commands::general_cv::list_general_cvs,
            commands::general_cv::save_general_cv,
            commands::general_cv::delete_general_cv,
            commands::general_cv::translate_cv_document,
            commands::tailoring::scrape_job_url,
            commands::tailoring::extract_job_details,
            commands::tailoring::create_tailored_application,
            commands::tailoring::retailor_application,
            commands::settings::get_settings,
            commands::settings::save_settings,
            commands::settings::list_providers,
            commands::settings::list_api_key_statuses,
            commands::settings::set_provider_api_key,
            commands::settings::delete_provider_api_key,
            commands::settings::list_oauth_statuses,
            commands::settings::start_oauth_sign_in,
            commands::settings::cancel_oauth_sign_in,
            commands::settings::sign_out_oauth,
            commands::settings::list_oauth_models,
            commands::settings::open_oauth_manage_usage,
            commands::settings::get_security_status,
            commands::pdf::list_cv_layouts,
            commands::pdf::export_cv_pdf,
            commands::templates::list_custom_templates,
            commands::templates::save_custom_template,
            commands::templates::delete_custom_template,
            commands::templates::generate_cv_template,
            commands::updater::get_app_version_info,
            commands::updater::check_for_updates,
            commands::updater::install_available_update,
            commands::updater::restart_to_apply_update,
            commands::updater::open_update_link,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Paperpuff");
}
