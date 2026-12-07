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

/// Priority level for a skill mentioned in a job posting.
#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum JobSkillPriority {
    #[default]
    Core,
    Preferred,
}

fn default_skill_category() -> String {
    "General".to_string()
}

/// A discrete, verifiable skill extracted from a job posting for Skill Check-In.
#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct JobSkillRequirement {
    pub name: String,
    #[serde(default = "default_skill_category")]
    pub category: String,
    #[serde(default)]
    pub priority: JobSkillPriority,
    #[serde(default)]
    pub context: String,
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
    #[serde(default)]
    pub required_skills: Vec<JobSkillRequirement>,
    pub fetched_at: String,
}
