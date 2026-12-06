use serde::{Deserialize, Serialize};

/// Raw page content fetched from a job posting URL.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ScrapedJobPage {
    pub url: String,
    pub final_url: String,
    pub page_title: String,
    pub extracted_text: String,
    pub fetched_at: String,
}

/// Structured job details extracted from a vacancy URL or pasted description.
#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct JobPosting {
    pub url: String,
    pub title: String,
    pub company: String,
    pub location: String,
    pub employment_type: String,
    pub description: String,
    pub requirements: Vec<String>,
    pub responsibilities: Vec<String>,
    pub fetched_at: String,
}
