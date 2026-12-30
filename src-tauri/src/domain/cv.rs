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

/// Customizable section headers and auxiliary labels rendered on a CV document.
/// Any empty field falls back to its standard English default so partial overrides work cleanly.
#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CvLabels {
    #[serde(default)]
    pub profile: String,
    #[serde(default)]
    pub experience: String,
    #[serde(default)]
    pub education: String,
    #[serde(default)]
    pub skills: String,
    #[serde(default)]
    pub languages: String,
    #[serde(default)]
    pub contact: String,
    #[serde(default)]
    pub present: String,
    #[serde(default)]
    pub core_skills: String,
}

impl CvLabels {
    /// Standard English CV labels.
    pub fn english() -> Self {
        Self {
            profile: "Profile".into(),
            experience: "Experience".into(),
            education: "Education".into(),
            skills: "Skills".into(),
            languages: "Languages".into(),
            contact: "Contact".into(),
            present: "Present".into(),
            core_skills: "Core".into(),
        }
    }

    /// Built-in localized CV section headers and labels for supported preset language codes.
    pub fn for_language_code(code: &str) -> Option<Self> {
        match code.trim().to_ascii_lowercase().as_str() {
            "en" => Some(Self::english()),
            "pt" => Some(Self {
                profile: "Perfil".into(),
                experience: "Experiência".into(),
                education: "Formação".into(),
                skills: "Competências".into(),
                languages: "Idiomas".into(),
                contact: "Contacto".into(),
                present: "Atual".into(),
                core_skills: "Principais".into(),
            }),
            "es" => Some(Self {
                profile: "Perfil".into(),
                experience: "Experiencia".into(),
                education: "Formación".into(),
                skills: "Habilidades".into(),
                languages: "Idiomas".into(),
                contact: "Contacto".into(),
                present: "Actualidad".into(),
                core_skills: "Principales".into(),
            }),
            "fr" => Some(Self {
                profile: "Profil".into(),
                experience: "Expérience".into(),
                education: "Formation".into(),
                skills: "Compétences".into(),
                languages: "Langues".into(),
                contact: "Contact".into(),
                present: "Présent".into(),
                core_skills: "Clés".into(),
            }),
            "de" => Some(Self {
                profile: "Profil".into(),
                experience: "Berufserfahrung".into(),
                education: "Ausbildung".into(),
                skills: "Kenntnisse".into(),
                languages: "Sprachen".into(),
                contact: "Kontakt".into(),
                present: "Heute".into(),
                core_skills: "Kernkompetenzen".into(),
            }),
            "it" => Some(Self {
                profile: "Profilo".into(),
                experience: "Esperienza".into(),
                education: "Formazione".into(),
                skills: "Competenze".into(),
                languages: "Lingue".into(),
                contact: "Contatti".into(),
                present: "Presente".into(),
                core_skills: "Principali".into(),
            }),
            "nl" => Some(Self {
                profile: "Profiel".into(),
                experience: "Werkervaring".into(),
                education: "Opleiding".into(),
                skills: "Vaardigheden".into(),
                languages: "Talen".into(),
                contact: "Contact".into(),
                present: "Heden".into(),
                core_skills: "Kern".into(),
            }),
            "pl" => Some(Self {
                profile: "Profil".into(),
                experience: "Doświadczenie".into(),
                education: "Wykształcenie".into(),
                skills: "Umiejętności".into(),
                languages: "Języki".into(),
                contact: "Kontakt".into(),
                present: "Obecnie".into(),
                core_skills: "Główne".into(),
            }),
            "sv" => Some(Self {
                profile: "Profil".into(),
                experience: "Erfarenhet".into(),
                education: "Utbildning".into(),
                skills: "Kompetenser".into(),
                languages: "Språk".into(),
                contact: "Kontakt".into(),
                present: "Nuvarande".into(),
                core_skills: "Kärna".into(),
            }),
            "nb" => Some(Self {
                profile: "Profil".into(),
                experience: "Erfaring".into(),
                education: "Utdanning".into(),
                skills: "Ferdigheter".into(),
                languages: "Språk".into(),
                contact: "Kontakt".into(),
                present: "Nåværende".into(),
                core_skills: "Kjerne".into(),
            }),
            "da" => Some(Self {
                profile: "Profil".into(),
                experience: "Erfaring".into(),
                education: "Uddannelse".into(),
                skills: "Kompetencer".into(),
                languages: "Sprog".into(),
                contact: "Kontakt".into(),
                present: "Nuværende".into(),
                core_skills: "Kerne".into(),
            }),
            "cs" => Some(Self {
                profile: "Profil".into(),
                experience: "Zkušenosti".into(),
                education: "Vzdělání".into(),
                skills: "Dovednosti".into(),
                languages: "Jazyky".into(),
                contact: "Kontakt".into(),
                present: "Současnost".into(),
                core_skills: "Hlavní".into(),
            }),
            "ro" => Some(Self {
                profile: "Profil".into(),
                experience: "Experiență".into(),
                education: "Educație".into(),
                skills: "Competențe".into(),
                languages: "Limbi".into(),
                contact: "Contact".into(),
                present: "Prezent".into(),
                core_skills: "Principale".into(),
            }),
            "tr" => Some(Self {
                profile: "Profil".into(),
                experience: "Deneyim".into(),
                education: "Eğitim".into(),
                skills: "Yetenekler".into(),
                languages: "Diller".into(),
                contact: "İletişim".into(),
                present: "Günümüz".into(),
                core_skills: "Temel".into(),
            }),
            "ca" => Some(Self {
                profile: "Perfil".into(),
                experience: "Experiència".into(),
                education: "Formació".into(),
                skills: "Competències".into(),
                languages: "Idiomes".into(),
                contact: "Contacte".into(),
                present: "Actualitat".into(),
                core_skills: "Principals".into(),
            }),
            _ => None,
        }
    }

    /// Resolves any missing or blank fields against standard English defaults.
    pub fn resolve(labels: Option<&CvLabels>) -> Self {
        let fallback = Self::english();
        let Some(custom) = labels else {
            return fallback;
        };
        let pick = |val: &str, default: String| {
            let trimmed = val.trim();
            if trimmed.is_empty() {
                default
            } else {
                trimmed.to_string()
            }
        };
        Self {
            profile: pick(&custom.profile, fallback.profile),
            experience: pick(&custom.experience, fallback.experience),
            education: pick(&custom.education, fallback.education),
            skills: pick(&custom.skills, fallback.skills),
            languages: pick(&custom.languages, fallback.languages),
            contact: pick(&custom.contact, fallback.contact),
            present: pick(&custom.present, fallback.present),
            core_skills: pick(&custom.core_skills, fallback.core_skills),
        }
    }

    /// Returns true when every label is empty or matches the English default.
    pub fn is_effectively_default(&self) -> bool {
        Self::resolve(Some(self)) == Self::english()
    }
}

/// Normalizes a language code (or falls back to slugifying the display language name).
pub fn normalize_language_code(raw_code: &str, fallback_name: &str) -> String {
    let source = if raw_code.trim().is_empty() {
        fallback_name
    } else {
        raw_code
    };
    let slug: String = source
        .trim()
        .to_ascii_lowercase()
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
        .collect();
    let compact: String = slug
        .split('-')
        .filter(|part| !part.is_empty())
        .collect::<Vec<_>>()
        .join("-")
        .chars()
        .take(24)
        .collect();
    if compact.is_empty() {
        "custom".to_string()
    } else {
        compact
    }
}

/// Returns the native display name for a built-in preset language code, if recognized.
pub fn default_language_name_for_code(code: &str) -> Option<&'static str> {
    match code.trim().to_ascii_lowercase().as_str() {
        "en" => Some("English"),
        "pt" => Some("Português"),
        "es" => Some("Español"),
        "fr" => Some("Français"),
        "de" => Some("Deutsch"),
        "it" => Some("Italiano"),
        "nl" => Some("Nederlands"),
        "pl" => Some("Polski"),
        "sv" => Some("Svenska"),
        "nb" => Some("Norsk"),
        "da" => Some("Dansk"),
        "cs" => Some("Čeština"),
        "ro" => Some("Română"),
        "tr" => Some("Türkçe"),
        "ca" => Some("Català"),
        _ => None,
    }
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
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub language: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub labels: Option<CvLabels>,
}

impl CvDocument {
    /// Returns fully resolved section headers and auxiliary labels with English fallbacks.
    pub fn resolved_labels(&self) -> CvLabels {
        CvLabels::resolve(self.labels.as_ref())
    }
}

/// Stored General CV version (e.g., English, Português, Deutsch) persisted encrypted at rest.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct GeneralCvRecord {
    pub id: String,
    pub language_code: String,
    pub language_name: String,
    #[serde(default)]
    pub is_primary: bool,
    pub document: CvDocument,
    pub layout_id: String,
    pub page_size: crate::domain::settings::PageSize,
    #[serde(default)]
    pub content_customized: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub profile_updated_at: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

/// Input payload for creating or updating a stored General CV version.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct GeneralCvInput {
    pub id: Option<String>,
    pub language_code: String,
    pub language_name: String,
    #[serde(default)]
    pub is_primary: bool,
    pub document: CvDocument,
    pub layout_id: String,
    pub page_size: crate::domain::settings::PageSize,
    #[serde(default)]
    pub content_customized: bool,
    #[serde(default)]
    pub profile_updated_at: Option<String>,
}

/// Result returned after translating a CV document with an AI provider.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct TranslatedCvResult {
    pub document: CvDocument,
    pub provider_used: String,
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
