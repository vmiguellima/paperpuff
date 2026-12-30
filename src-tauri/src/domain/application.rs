use serde::{Deserialize, Serialize};

use crate::domain::cv::{CvDocument, GroundingReport};
use crate::domain::job::JobPosting;

#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum ApplicationStatus {
    #[default]
    Draft,
    Applied,
    Interviewing,
    Offer,
    Rejected,
    Withdrawn,
}

impl ApplicationStatus {
    pub fn as_str(&self) -> &'static str {
        match self {
            ApplicationStatus::Draft => "draft",
            ApplicationStatus::Applied => "applied",
            ApplicationStatus::Interviewing => "interviewing",
            ApplicationStatus::Offer => "offer",
            ApplicationStatus::Rejected => "rejected",
            ApplicationStatus::Withdrawn => "withdrawn",
        }
    }

    pub fn from_str_value(s: &str) -> Self {
        match s {
            "applied" => ApplicationStatus::Applied,
            "interviewing" => ApplicationStatus::Interviewing,
            "offer" => ApplicationStatus::Offer,
            "rejected" => ApplicationStatus::Rejected,
            "withdrawn" => ApplicationStatus::Withdrawn,
            _ => ApplicationStatus::Draft,
        }
    }
}

/// Tracked job application with its job details, tailored CV snapshot, date, and status.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ApplicationRecord {
    pub id: String,
    pub job: JobPosting,
    pub tailored_cv: CvDocument,
    pub layout_id: String,
    pub grounding_report: GroundingReport,
    pub status: ApplicationStatus,
    pub applied_date: String,
    pub notes: String,
    pub provider_used: String,
    pub created_at: String,
    pub updated_at: String,
}

/// Lightweight list item for the application tracker overview.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ApplicationSummary {
    pub id: String,
    pub job_title: String,
    pub company: String,
    pub location: String,
    pub job_url: String,
    pub status: ApplicationStatus,
    pub applied_date: String,
    pub layout_id: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub language: Option<String>,
    pub updated_at: String,
}

impl From<&ApplicationRecord> for ApplicationSummary {
    fn from(record: &ApplicationRecord) -> Self {
        Self {
            id: record.id.clone(),
            job_title: record.job.title.clone(),
            company: record.job.company.clone(),
            location: record.job.location.clone(),
            job_url: record.job.url.clone(),
            status: record.status,
            applied_date: record.applied_date.clone(),
            layout_id: record.layout_id.clone(),
            language: record.tailored_cv.language.clone(),
            updated_at: record.updated_at.clone(),
        }
    }
}
