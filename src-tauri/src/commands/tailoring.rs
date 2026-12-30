use tauri::State;

use crate::domain::application::ApplicationRecord;
use crate::domain::cv::CvLabels;
use crate::domain::job::{JobPosting, ScrapedJobPage};
use crate::error::AppResult;
use crate::services::{tailoring_service, AppServices};

#[tauri::command]
pub async fn scrape_job_url(url: String) -> AppResult<ScrapedJobPage> {
    tailoring_service::scrape_job_url(&url).await
}

#[tauri::command]
pub async fn extract_job_details(
    services: State<'_, AppServices>,
    url: String,
    page_title: String,
    raw_text: String,
    provider_id: Option<String>,
) -> AppResult<JobPosting> {
    tailoring_service::extract_job_details(&services, url, page_title, raw_text, provider_id).await
}

#[tauri::command]
pub async fn create_tailored_application(
    services: State<'_, AppServices>,
    job: JobPosting,
    layout_id: Option<String>,
    provider_id: Option<String>,
    language_code: Option<String>,
    labels: Option<CvLabels>,
) -> AppResult<ApplicationRecord> {
    tailoring_service::create_tailored_application(
        &services,
        job,
        layout_id,
        provider_id,
        language_code,
        labels,
    )
    .await
}

#[tauri::command]
pub async fn retailor_application(
    services: State<'_, AppServices>,
    id: String,
    provider_id: Option<String>,
) -> AppResult<ApplicationRecord> {
    tailoring_service::retailor_application(&services, &id, provider_id).await
}
