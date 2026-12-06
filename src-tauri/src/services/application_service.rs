use std::fs;
use std::path::Path;

use chrono::Utc;

use crate::domain::application::{ApplicationRecord, ApplicationStatus, ApplicationSummary};
use crate::domain::cv::{CvDocument, CvLayoutMeta};
use crate::domain::job::JobPosting;
use crate::domain::settings::PageSize;
use crate::error::{AppError, AppResult};
use crate::services::AppServices;

pub fn list_applications(services: &AppServices) -> AppResult<Vec<ApplicationSummary>> {
    services.storage.list_applications()
}

pub fn get_application(services: &AppServices, id: &str) -> AppResult<ApplicationRecord> {
    services
        .storage
        .get_application(id)?
        .ok_or_else(|| AppError::NotFound(format!("Application '{id}' not found.")))
}

pub fn update_application(
    services: &AppServices,
    mut record: ApplicationRecord,
) -> AppResult<ApplicationRecord> {
    if record.id.trim().is_empty() {
        return Err(AppError::Validation("Application ID is required.".into()));
    }
    record.updated_at = Utc::now().to_rfc3339();
    services.storage.save_application(&record)?;
    Ok(record)
}

pub fn update_application_status(
    services: &AppServices,
    id: &str,
    status: ApplicationStatus,
    applied_date: Option<String>,
) -> AppResult<ApplicationRecord> {
    let mut record = get_application(services, id)?;
    record.status = status;
    if let Some(date) = applied_date.filter(|d| !d.trim().is_empty()) {
        record.applied_date = date.trim().to_string();
    }
    record.updated_at = Utc::now().to_rfc3339();
    services.storage.save_application(&record)?;
    Ok(record)
}

pub fn update_application_cv(
    services: &AppServices,
    id: &str,
    tailored_cv: CvDocument,
    layout_id: Option<String>,
) -> AppResult<ApplicationRecord> {
    let mut record = get_application(services, id)?;
    record.tailored_cv = tailored_cv;
    if let Some(layout) = layout_id.filter(|l| !l.trim().is_empty()) {
        record.layout_id = layout;
    }
    record.updated_at = Utc::now().to_rfc3339();
    services.storage.save_application(&record)?;
    Ok(record)
}

pub fn update_application_details(
    services: &AppServices,
    id: &str,
    job: JobPosting,
    status: ApplicationStatus,
    applied_date: String,
    notes: String,
) -> AppResult<ApplicationRecord> {
    let mut record = get_application(services, id)?;
    record.job = job;
    record.status = status;
    record.applied_date = applied_date.trim().to_string();
    record.notes = notes;
    record.updated_at = Utc::now().to_rfc3339();
    services.storage.save_application(&record)?;
    Ok(record)
}

pub fn delete_application(services: &AppServices, id: &str) -> AppResult<()> {
    let deleted = services.storage.delete_application(id)?;
    if !deleted {
        return Err(AppError::NotFound(format!("Application '{id}' not found.")));
    }
    Ok(())
}

pub fn list_cv_layouts(services: &AppServices) -> AppResult<Vec<CvLayoutMeta>> {
    crate::services::template_service::list_all_layouts(services)
}

pub fn export_cv_to_pdf_file(
    services: &AppServices,
    cv: &CvDocument,
    layout_id: &str,
    page_size: PageSize,
    output_path: &str,
) -> AppResult<String> {
    let trimmed = output_path.trim();
    if trimmed.is_empty() {
        return Err(AppError::Validation("Export path cannot be empty.".into()));
    }

    let pdf_bytes =
        crate::services::template_service::render_cv_pdf(services, layout_id, cv, page_size)?;
    let path = Path::new(trimmed);
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent)
                .map_err(|e| AppError::Pdf(format!("Could not prepare export folder: {e}")))?;
        }
    }

    fs::write(path, pdf_bytes)
        .map_err(|e| AppError::Pdf(format!("Failed to write PDF file to '{trimmed}': {e}")))?;

    Ok(trimmed.to_string())
}
