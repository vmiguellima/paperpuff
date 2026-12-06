use serde::{Deserialize, Serialize};

use crate::error::{AppError, AppResult};

/// Candidate contact and header information used on generated CVs.
#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ContactInfo {
    pub full_name: String,
    pub headline: String,
    pub email: String,
    pub phone: String,
    pub location: String,
    pub website: String,
    pub linkedin: String,
    pub github: String,
}

/// Work experience item stored in the user's master profile.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ExperienceItem {
    pub id: String,
    pub role: String,
    pub company: String,
    pub location: String,
    pub start_date: String,
    pub end_date: Option<String>,
    pub current: bool,
    pub summary: String,
    pub highlights: Vec<String>,
    pub technologies: Vec<String>,
}

/// Education entry stored in the user's master profile.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct EducationItem {
    pub id: String,
    pub degree: String,
    pub field_of_study: String,
    pub institution: String,
    pub location: String,
    pub start_date: String,
    pub end_date: Option<String>,
    pub honors: String,
    pub highlights: Vec<String>,
}

/// Skill item stored in the user's master profile.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct SkillItem {
    pub id: String,
    pub name: String,
    pub category: String,
    pub proficiency: Option<String>,
}

/// Spoken/written language entry stored in the user's master profile.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct LanguageItem {
    pub id: String,
    pub name: String,
    pub proficiency: String,
}

/// Complete master profile - the single source of truth for factual CV generation.
#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct UserProfile {
    pub contact: ContactInfo,
    pub summary: String,
    pub experiences: Vec<ExperienceItem>,
    pub education: Vec<EducationItem>,
    pub skills: Vec<SkillItem>,
    pub languages: Vec<LanguageItem>,
    pub updated_at: String,
}

impl UserProfile {
    /// Trim whitespace and normalize empty entries before persisting.
    pub fn sanitize(&mut self) {
        self.contact.full_name = self.contact.full_name.trim().to_string();
        self.contact.headline = self.contact.headline.trim().to_string();
        self.contact.email = self.contact.email.trim().to_string();
        self.contact.phone = self.contact.phone.trim().to_string();
        self.contact.location = self.contact.location.trim().to_string();
        self.contact.website = self.contact.website.trim().to_string();
        self.contact.linkedin = self.contact.linkedin.trim().to_string();
        self.contact.github = self.contact.github.trim().to_string();
        self.summary = self.summary.trim().to_string();

        for exp in &mut self.experiences {
            exp.role = exp.role.trim().to_string();
            exp.company = exp.company.trim().to_string();
            exp.location = exp.location.trim().to_string();
            exp.start_date = exp.start_date.trim().to_string();
            exp.end_date = if exp.current {
                None
            } else {
                exp.end_date
                    .as_deref()
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                    .map(ToString::to_string)
            };
            exp.summary = exp.summary.trim().to_string();
            exp.highlights = exp
                .highlights
                .iter()
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty())
                .collect();
            exp.technologies = exp
                .technologies
                .iter()
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty())
                .collect();
        }

        for edu in &mut self.education {
            edu.degree = edu.degree.trim().to_string();
            edu.field_of_study = edu.field_of_study.trim().to_string();
            edu.institution = edu.institution.trim().to_string();
            edu.location = edu.location.trim().to_string();
            edu.start_date = edu.start_date.trim().to_string();
            edu.end_date = edu
                .end_date
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(ToString::to_string);
            edu.honors = edu.honors.trim().to_string();
            edu.highlights = edu
                .highlights
                .iter()
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty())
                .collect();
        }

        for skill in &mut self.skills {
            skill.name = skill.name.trim().to_string();
            skill.category = if skill.category.trim().is_empty() {
                "General".to_string()
            } else {
                skill.category.trim().to_string()
            };
            skill.proficiency = skill
                .proficiency
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(ToString::to_string);
        }

        for lang in &mut self.languages {
            lang.name = lang.name.trim().to_string();
            lang.proficiency = lang.proficiency.trim().to_string();
        }
    }

    pub fn validate(&self) -> AppResult<()> {
        for exp in &self.experiences {
            if exp.id.trim().is_empty() {
                return Err(AppError::Validation(
                    "Each experience entry must have an ID.".into(),
                ));
            }
            if exp.role.trim().is_empty() || exp.company.trim().is_empty() {
                return Err(AppError::Validation(
                    "Each experience entry requires both a role and a company.".into(),
                ));
            }
        }
        for edu in &self.education {
            if edu.id.trim().is_empty() {
                return Err(AppError::Validation(
                    "Each education entry must have an ID.".into(),
                ));
            }
            if edu.institution.trim().is_empty() || edu.degree.trim().is_empty() {
                return Err(AppError::Validation(
                    "Each education entry requires both an institution and a degree.".into(),
                ));
            }
        }
        for skill in &self.skills {
            if skill.name.trim().is_empty() {
                return Err(AppError::Validation("Skill names cannot be empty.".into()));
            }
        }
        for lang in &self.languages {
            if lang.name.trim().is_empty() {
                return Err(AppError::Validation(
                    "Language names cannot be empty.".into(),
                ));
            }
        }
        Ok(())
    }

    /// Checks whether the profile has enough factual information to tailor a CV.
    pub fn has_tailorable_content(&self) -> bool {
        !self.experiences.is_empty()
            || !self.education.is_empty()
            || !self.skills.is_empty()
            || !self.languages.is_empty()
    }
}
