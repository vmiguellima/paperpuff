use serde::{Deserialize, Serialize};

use crate::domain::profile::ContactInfo;

pub const DEFAULT_LAYOUT_ID: &str = "classic-editorial";

/// Tailored work experience item anchored to a verified profile experience ID.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct TailoredExperience {
    pub source_id: String,
    pub role: String,
    pub company: String,
    pub location: String,
    pub start_date: String,
    pub end_date: Option<String>,
    pub current: bool,
    pub highlights: Vec<String>,
    pub included: bool,
}

/// Tailored education item anchored to a verified profile education ID.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct TailoredEducation {
    pub source_id: String,
    pub degree: String,
    pub field_of_study: String,
    pub institution: String,
    pub location: String,
    pub start_date: String,
    pub end_date: Option<String>,
    pub honors: String,
    pub highlights: Vec<String>,
    pub included: bool,
}

/// Tailored skill item anchored to a verified profile skill ID.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct TailoredSkill {
    pub source_id: String,
    pub name: String,
    pub category: String,
    pub included: bool,
}

/// Tailored language item anchored to a verified profile language ID.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct TailoredLanguage {
    pub source_id: String,
    pub name: String,
    pub proficiency: String,
    pub included: bool,
}

/// Tailored entry inside a custom CV section, anchored to a verified profile item ID.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct TailoredCustomSectionItem {
    pub source_id: String,
    pub title: String,
    #[serde(default)]
    pub subtitle: String,
    #[serde(default)]
    pub location: String,
    #[serde(default)]
    pub url: String,
    #[serde(default)]
    pub start_date: String,
    #[serde(default)]
    pub end_date: Option<String>,
    #[serde(default)]
    pub current: bool,
    #[serde(default)]
    pub highlights: Vec<String>,
    pub included: bool,
}

/// Tailored custom CV section anchored to a verified profile custom section ID.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct TailoredCustomSection {
    pub source_id: String,
    pub title: String,
    #[serde(default)]
    pub items: Vec<TailoredCustomSectionItem>,
    pub included: bool,
}

/// Grounding audit report proving that no qualifications or experience were invented.
#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct GroundingReport {
    /// Strengths in the user's saved profile that match this vacancy.
    pub matched_strengths: Vec<String>,
    /// Vacancy requirements absent from the user's saved profile (informational only; never added to CV).
    pub missing_requirements: Vec<String>,
    /// Any ungrounded items stripped or anchored back to canonical profile data during validation.
    pub integrity_notes: Vec<String>,
    /// Count of verified profile records linked into this CV.
    pub verified_source_count: usize,
}

/// Complete, editable CV document rendered by layouts and exported to PDF.
#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CvDocument {
    pub contact: ContactInfo,
    pub target_role: String,
    pub summary: String,
    pub experiences: Vec<TailoredExperience>,
    pub education: Vec<TailoredEducation>,
    pub skills: Vec<TailoredSkill>,
    pub languages: Vec<TailoredLanguage>,
    #[serde(default)]
    pub custom_sections: Vec<TailoredCustomSection>,
}

/// Metadata describing an available CV layout (shared between backend PDF renderer & frontend preview).
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CvLayoutMeta {
    pub id: String,
    pub name: String,
    pub description: String,
    pub page_size: String,
    #[serde(default)]
    pub is_custom: bool,
}
