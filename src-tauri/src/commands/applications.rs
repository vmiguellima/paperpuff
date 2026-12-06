use tauri::State;

use crate::domain::application::{ApplicationRecord, ApplicationStatus, ApplicationSummary};
use crate::domain::cv::CvDocument;
use crate::domain::job::JobPosting;
use crate::error::AppResult;
use crate::services::{application_service, AppServices};

#[tauri::command]
pub fn list_applications(services: State<'_, AppServices>) -> AppResult<Vec<ApplicationSummary>> {
    application_service::list_applications(&services)
}

#[tauri::command]
pub fn get_application(
    services: State<'_, AppServices>,
    id: String,
) -> AppResult<ApplicationRecord> {
    application_service::get_application(&services, &id)
}

#[tauri::command]
pub fn update_application_status(
    services: State<'_, AppServices>,
    id: String,
    status: ApplicationStatus,
    applied_date: Option<String>,
) -> AppResult<ApplicationRecord> {
    application_service::update_application_status(&services, &id, status, applied_date)
}

#[tauri::command]
pub fn update_application_cv(
    services: State<'_, AppServices>,
    id: String,
    tailored_cv: CvDocument,
    layout_id: Option<String>,
) -> AppResult<ApplicationRecord> {
    application_service::update_application_cv(&services, &id, tailored_cv, layout_id)
}

#[tauri::command]
pub fn update_application_details(
    services: State<'_, AppServices>,
    id: String,
    job: JobPosting,
    status: ApplicationStatus,
    applied_date: String,
    notes: String,
) -> AppResult<ApplicationRecord> {
    application_service::update_application_details(
        &services,
        &id,
        job,
        status,
        applied_date,
        notes,
    )
}

#[tauri::command]
pub fn delete_application(services: State<'_, AppServices>, id: String) -> AppResult<()> {
    application_service::delete_application(&services, &id)
}
