use std::collections::HashSet;
use std::fmt;

use async_trait::async_trait;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::domain::job::JobPosting;
use crate::domain::profile::{
    ContactInfo, CustomSection, CustomSectionItem, EducationItem, ExperienceItem, LanguageItem,
    SkillItem, UserProfile,
};
use crate::domain::settings::{ProviderAuthMethod, ProviderMetadata};
use crate::domain::template::CvTemplateStyle;
use crate::error::AppResult;

/// Runtime configuration passed into an AI provider invocation.
/// `api_key` and `oauth_access_token` are retrieved on-demand from the OS credential store
/// and never persisted in logs or DB.
#[derive(Clone)]
pub struct ProviderRuntimeConfig {
    pub model: String,
    pub base_url: Option<String>,
    pub api_key: Option<String>,
    pub auth_method: ProviderAuthMethod,
    pub oauth_access_token: Option<String>,
}

impl fmt::Debug for ProviderRuntimeConfig {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.debug_struct("ProviderRuntimeConfig")
            .field("model", &self.model)
            .field("base_url", &self.base_url)
            .field("auth_method", &self.auth_method)
            .field("api_key", &self.api_key.as_ref().map(|_| "[REDACTED]"))
            .field(
                "oauth_access_token",
                &self.oauth_access_token.as_ref().map(|_| "[REDACTED]"),
            )
            .finish()
    }
}

/// Input to structured job extraction from scraped page text or pasted text.
#[derive(Debug, Clone)]
pub struct JobExtractionInput {
    pub url: String,
    pub page_title: String,
    pub raw_text: String,
    pub fetched_at: String,
}

/// Input to structured profile prefill from an existing CV file or pasted resume text.
#[derive(Debug, Clone)]
pub struct ProfileExtractionInput {
    pub raw_text: String,
    pub file_name: Option<String>,
}

/// Input to CV tailoring.
#[derive(Debug, Clone)]
pub struct TailorCvInput {
    pub profile: UserProfile,
    pub job: JobPosting,
    pub target_language: Option<String>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RawExtractedContact {
    #[serde(default)]
    pub full_name: String,
    #[serde(default)]
    pub headline: String,
    #[serde(default)]
    pub email: String,
    #[serde(default)]
    pub phone: String,
    #[serde(default)]
    pub location: String,
    #[serde(default)]
    pub website: String,
    #[serde(default)]
    pub linkedin: String,
    #[serde(default)]
    pub github: String,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RawExtractedExperience {
    #[serde(default)]
    pub role: String,
    #[serde(default)]
    pub company: String,
    #[serde(default)]
    pub location: String,
    #[serde(default)]
    pub start_date: String,
    #[serde(default)]
    pub end_date: Option<String>,
    #[serde(default)]
    pub current: bool,
    #[serde(default)]
    pub summary: String,
    #[serde(default)]
    pub highlights: Vec<String>,
    #[serde(default)]
    pub technologies: Vec<String>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RawExtractedEducation {
    #[serde(default)]
    pub degree: String,
    #[serde(default)]
    pub field_of_study: String,
    #[serde(default)]
    pub institution: String,
    #[serde(default)]
    pub location: String,
    #[serde(default)]
    pub start_date: String,
    #[serde(default)]
    pub end_date: Option<String>,
    #[serde(default)]
    pub honors: String,
    #[serde(default)]
    pub highlights: Vec<String>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RawExtractedSkill {
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub category: String,
    #[serde(default)]
    pub proficiency: Option<String>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RawExtractedLanguage {
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub proficiency: String,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RawExtractedCustomSectionItem {
    #[serde(default)]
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
    pub summary: String,
    #[serde(default)]
    pub highlights: Vec<String>,
    #[serde(default)]
    pub technologies: Vec<String>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RawExtractedCustomSection {
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub items: Vec<RawExtractedCustomSectionItem>,
}

/// Structured profile parsed from an existing CV before final review/save.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RawExtractedProfile {
    #[serde(default)]
    pub contact: RawExtractedContact,
    #[serde(default)]
    pub summary: String,
    #[serde(default)]
    pub experiences: Vec<RawExtractedExperience>,
    #[serde(default)]
    pub education: Vec<RawExtractedEducation>,
    #[serde(default)]
    pub skills: Vec<RawExtractedSkill>,
    #[serde(default)]
    pub languages: Vec<RawExtractedLanguage>,
    #[serde(default)]
    pub custom_sections: Vec<RawExtractedCustomSection>,
}

impl RawExtractedProfile {
    /// Converts raw extracted profile fields into a sanitized `UserProfile` with fresh UUIDs,
    /// filtering empty entries and deduplicating skills/languages.
    pub fn into_user_profile(self) -> UserProfile {
        let experiences: Vec<ExperienceItem> = self
            .experiences
            .into_iter()
            .filter(|e| !e.role.trim().is_empty() || !e.company.trim().is_empty())
            .map(|e| ExperienceItem {
                id: Uuid::new_v4().to_string(),
                role: if e.role.trim().is_empty() {
                    "Role".to_string()
                } else {
                    e.role.trim().to_string()
                },
                company: if e.company.trim().is_empty() {
                    "Company".to_string()
                } else {
                    e.company.trim().to_string()
                },
                location: e.location.trim().to_string(),
                start_date: e.start_date.trim().to_string(),
                end_date: if e.current {
                    None
                } else {
                    e.end_date
                        .as_deref()
                        .map(str::trim)
                        .filter(|s| !s.is_empty() && !s.eq_ignore_ascii_case("present"))
                        .map(ToString::to_string)
                },
                current: e.current
                    || e.end_date
                        .as_deref()
                        .is_some_and(|s| s.trim().eq_ignore_ascii_case("present")),
                summary: e.summary.trim().to_string(),
                highlights: e
                    .highlights
                    .into_iter()
                    .map(|h| h.trim().to_string())
                    .filter(|h| !h.is_empty())
                    .collect(),
                technologies: e
                    .technologies
                    .into_iter()
                    .map(|t| t.trim().to_string())
                    .filter(|t| !t.is_empty())
                    .collect(),
            })
            .collect();

        let education: Vec<EducationItem> = self
            .education
            .into_iter()
            .filter(|e| !e.institution.trim().is_empty() || !e.degree.trim().is_empty())
            .map(|e| EducationItem {
                id: Uuid::new_v4().to_string(),
                degree: if e.degree.trim().is_empty() {
                    "Qualification".to_string()
                } else {
                    e.degree.trim().to_string()
                },
                field_of_study: e.field_of_study.trim().to_string(),
                institution: if e.institution.trim().is_empty() {
                    "Institution".to_string()
                } else {
                    e.institution.trim().to_string()
                },
                location: e.location.trim().to_string(),
                start_date: e.start_date.trim().to_string(),
                end_date: e
                    .end_date
                    .as_deref()
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                    .map(ToString::to_string),
                honors: e.honors.trim().to_string(),
                highlights: e
                    .highlights
                    .into_iter()
                    .map(|h| h.trim().to_string())
                    .filter(|h| !h.is_empty())
                    .collect(),
            })
            .collect();

        let mut seen_skills = HashSet::new();
        let skills: Vec<SkillItem> = self
            .skills
            .into_iter()
            .filter(|s| !s.name.trim().is_empty())
            .filter(|s| seen_skills.insert(s.name.trim().to_ascii_lowercase()))
            .map(|s| SkillItem {
                id: Uuid::new_v4().to_string(),
                name: s.name.trim().to_string(),
                category: if s.category.trim().is_empty() {
                    "General".to_string()
                } else {
                    s.category.trim().to_string()
                },
                proficiency: s
                    .proficiency
                    .as_deref()
                    .map(str::trim)
                    .filter(|p| !p.is_empty())
                    .map(ToString::to_string),
            })
            .collect();

        let mut seen_langs = HashSet::new();
        let languages: Vec<LanguageItem> = self
            .languages
            .into_iter()
            .filter(|l| !l.name.trim().is_empty())
            .filter(|l| seen_langs.insert(l.name.trim().to_ascii_lowercase()))
            .map(|l| LanguageItem {
                id: Uuid::new_v4().to_string(),
                name: l.name.trim().to_string(),
                proficiency: if l.proficiency.trim().is_empty() {
                    "Professional (C1)".to_string()
                } else {
                    l.proficiency.trim().to_string()
                },
            })
            .collect();

        let custom_sections: Vec<CustomSection> = self
            .custom_sections
            .into_iter()
            .filter_map(|sec| {
                let sec_title = sec.title.trim().to_string();
                let items: Vec<CustomSectionItem> = sec
                    .items
                    .into_iter()
                    .filter(|item| {
                        !item.title.trim().is_empty()
                            || !item.summary.trim().is_empty()
                            || item.highlights.iter().any(|h| !h.trim().is_empty())
                    })
                    .map(|item| {
                        let is_current = item.current
                            || item
                                .end_date
                                .as_deref()
                                .is_some_and(|s| s.trim().eq_ignore_ascii_case("present"));
                        CustomSectionItem {
                            id: Uuid::new_v4().to_string(),
                            title: if item.title.trim().is_empty() {
                                "Entry".to_string()
                            } else {
                                item.title.trim().to_string()
                            },
                            subtitle: item.subtitle.trim().to_string(),
                            location: item.location.trim().to_string(),
                            url: item.url.trim().to_string(),
                            start_date: item.start_date.trim().to_string(),
                            end_date: if is_current {
                                None
                            } else {
                                item.end_date
                                    .as_deref()
                                    .map(str::trim)
                                    .filter(|s| !s.is_empty() && !s.eq_ignore_ascii_case("present"))
                                    .map(ToString::to_string)
                            },
                            current: is_current,
                            summary: item.summary.trim().to_string(),
                            highlights: item
                                .highlights
                                .into_iter()
                                .map(|h| h.trim().to_string())
                                .filter(|h| !h.is_empty())
                                .collect(),
                            technologies: item
                                .technologies
                                .into_iter()
                                .map(|t| t.trim().to_string())
                                .filter(|t| !t.is_empty())
                                .collect(),
                        }
                    })
                    .collect();

                if sec_title.is_empty() || items.is_empty() {
                    None
                } else {
                    Some(CustomSection {
                        id: Uuid::new_v4().to_string(),
                        title: sec_title,
                        items,
                    })
                }
            })
            .collect();

        let mut profile = UserProfile {
            contact: ContactInfo {
                full_name: self.contact.full_name,
                headline: self.contact.headline,
                email: self.contact.email,
                phone: self.contact.phone,
                location: self.contact.location,
                website: self.contact.website,
                linkedin: self.contact.linkedin,
                github: self.contact.github,
            },
            summary: self.summary,
            experiences,
            education,
            skills,
            languages,
            custom_sections,
            updated_at: String::new(),
        };
        profile.sanitize();
        profile
    }
}

/// Raw ungrounded experience selection returned by an AI provider before strict profile anchoring.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RawTailoredExperience {
    pub source_id: String,
    #[serde(default)]
    pub highlights: Vec<String>,
    #[serde(default = "default_true")]
    pub included: bool,
}

/// Raw ungrounded education selection returned by an AI provider before strict profile anchoring.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RawTailoredEducation {
    pub source_id: String,
    #[serde(default)]
    pub highlights: Vec<String>,
    #[serde(default = "default_true")]
    pub included: bool,
}

/// Raw ungrounded custom section item returned by an AI provider before strict profile anchoring.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RawTailoredCustomSectionItem {
    pub source_id: String,
    #[serde(default)]
    pub highlights: Vec<String>,
    #[serde(default = "default_true")]
    pub included: bool,
}

/// Raw ungrounded custom section returned by an AI provider before strict profile anchoring.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RawTailoredCustomSection {
    pub source_id: String,
    #[serde(default)]
    pub items: Vec<RawTailoredCustomSectionItem>,
    #[serde(default = "default_true")]
    pub included: bool,
}

/// Raw structured tailoring output produced by an AI provider.
/// Always validated and anchored against `UserProfile` via `ground_tailored_cv`.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RawTailoredCvOutput {
    #[serde(default)]
    pub target_role: String,
    #[serde(default)]
    pub summary: String,
    #[serde(default)]
    pub experiences: Vec<RawTailoredExperience>,
    #[serde(default)]
    pub education: Vec<RawTailoredEducation>,
    #[serde(default)]
    pub custom_sections: Vec<RawTailoredCustomSection>,
    #[serde(default)]
    pub selected_skill_ids: Vec<String>,
    #[serde(default)]
    pub selected_language_ids: Vec<String>,
    #[serde(default)]
    pub matched_strengths: Vec<String>,
    #[serde(default)]
    pub missing_requirements: Vec<String>,
}

/// Input to AI-assisted declarative CV template generation.
/// Contains ONLY visual style preferences (and optional base tokens) - never user PII or CV facts.
#[derive(Debug, Clone)]
pub struct TemplateGenerationInput {
    pub prompt: String,
    pub base_style: Option<CvTemplateStyle>,
}

/// Live progress update emitted during AI CV translation so the UI can show real-time status.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct TranslationProgressEvent {
    pub stage: String,
    pub message: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
    pub percent: u8,
    #[serde(default)]
    pub completed_sections: Vec<String>,
}

pub type TranslationProgressCallback =
    std::sync::Arc<dyn Fn(TranslationProgressEvent) + Send + Sync>;

/// Input to grounded AI CV / Profile translation.
#[derive(Clone)]
pub struct CvTranslationInput {
    pub document: crate::domain::cv::CvDocument,
    pub target_language: String,
    pub target_language_code: Option<String>,
    pub suggested_labels: Option<crate::domain::cv::CvLabels>,
    pub experience_summaries: std::collections::HashMap<String, String>,
    pub custom_item_summaries: std::collections::HashMap<String, String>,
    pub skill_proficiencies: std::collections::HashMap<String, String>,
    pub on_progress: Option<TranslationProgressCallback>,
}

impl fmt::Debug for CvTranslationInput {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.debug_struct("CvTranslationInput")
            .field("target_language", &self.target_language)
            .field("target_language_code", &self.target_language_code)
            .field("has_progress_callback", &self.on_progress.is_some())
            .finish()
    }
}

impl CvTranslationInput {
    pub fn emit_progress(&self, event: TranslationProgressEvent) {
        if let Some(cb) = &self.on_progress {
            cb(event);
        }
    }
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RawTranslatedContact {
    #[serde(default)]
    pub headline: String,
    #[serde(default)]
    pub location: String,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RawTranslatedExperience {
    #[serde(default)]
    pub source_id: String,
    #[serde(default)]
    pub role: String,
    #[serde(default)]
    pub location: String,
    #[serde(default)]
    pub summary: String,
    #[serde(default)]
    pub highlights: Vec<String>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RawTranslatedEducation {
    #[serde(default)]
    pub source_id: String,
    #[serde(default)]
    pub degree: String,
    #[serde(default)]
    pub field_of_study: String,
    #[serde(default)]
    pub institution: String,
    #[serde(default)]
    pub location: String,
    #[serde(default)]
    pub honors: String,
    #[serde(default)]
    pub highlights: Vec<String>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RawTranslatedSkill {
    #[serde(default)]
    pub source_id: String,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub category: String,
    #[serde(default)]
    pub proficiency: Option<String>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RawTranslatedLanguage {
    #[serde(default)]
    pub source_id: String,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub proficiency: String,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RawTranslatedCustomSectionItem {
    #[serde(default)]
    pub source_id: String,
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub subtitle: String,
    #[serde(default)]
    pub location: String,
    #[serde(default)]
    pub summary: String,
    #[serde(default)]
    pub highlights: Vec<String>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RawTranslatedCustomSection {
    #[serde(default)]
    pub source_id: String,
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub items: Vec<RawTranslatedCustomSectionItem>,
}

/// Compact, tolerant translation payload returned by an AI provider before strict factual anchoring.
/// Accepts both the slim translatable-only format and full `CvDocument` JSON responses.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RawTranslatedCv {
    #[serde(default)]
    pub labels: Option<crate::domain::cv::CvLabels>,
    #[serde(default)]
    pub target_role: String,
    #[serde(default)]
    pub contact_location: String,
    #[serde(default)]
    pub contact_headline: String,
    #[serde(default)]
    pub contact: Option<RawTranslatedContact>,
    #[serde(default)]
    pub summary: String,
    #[serde(default)]
    pub experiences: Vec<RawTranslatedExperience>,
    #[serde(default)]
    pub education: Vec<RawTranslatedEducation>,
    #[serde(default)]
    pub skills: Vec<RawTranslatedSkill>,
    #[serde(default)]
    pub languages: Vec<RawTranslatedLanguage>,
    #[serde(default)]
    pub custom_sections: Vec<RawTranslatedCustomSection>,
}

/// Raw declarative template style returned by an AI provider before strict domain validation & WCAG checks.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RawGeneratedTemplate {
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub style: CvTemplateStyle,
}

fn default_true() -> bool {
    true
}

/// Extensible AI provider contract.
/// Implement this trait and register the provider in `ProviderRegistry` to add a new AI backend.
#[async_trait]
pub trait AiProvider: Send + Sync {
    fn id(&self) -> &'static str;
    fn metadata(&self) -> ProviderMetadata;

    async fn extract_job(
        &self,
        input: &JobExtractionInput,
        config: &ProviderRuntimeConfig,
    ) -> AppResult<JobPosting>;

    async fn extract_profile(
        &self,
        input: &ProfileExtractionInput,
        config: &ProviderRuntimeConfig,
    ) -> AppResult<RawExtractedProfile>;

    async fn tailor_cv(
        &self,
        input: &TailorCvInput,
        config: &ProviderRuntimeConfig,
    ) -> AppResult<RawTailoredCvOutput>;

    async fn generate_template(
        &self,
        input: &TemplateGenerationInput,
        config: &ProviderRuntimeConfig,
    ) -> AppResult<RawGeneratedTemplate>;

    async fn translate_cv(
        &self,
        input: &CvTranslationInput,
        config: &ProviderRuntimeConfig,
    ) -> AppResult<RawTranslatedCv>;
}
