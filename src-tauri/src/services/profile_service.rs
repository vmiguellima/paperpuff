use std::collections::{HashMap, HashSet};

use chrono::Utc;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::ai::grounding::ground_translated_profile;
use crate::ai::provider::{CvTranslationInput, ProfileExtractionInput};
use crate::domain::cv::{
    default_language_name_for_code, normalize_language_code, CvDocument, CvLabels,
    TailoredCustomSection, TailoredCustomSectionItem, TailoredEducation, TailoredExperience,
    TailoredLanguage, TailoredSkill,
};
use crate::domain::profile::{
    ContactInfo, CustomSection, CustomSectionItem, EducationItem, ExperienceItem, LanguageItem,
    ProfileRecord, ProfileRecordInput, SkillItem, TranslatedProfileResult, UserProfile,
};
use crate::error::{AppError, AppResult};
use crate::parser::cv_file::{extract_text_from_cv_bytes, read_cv_file_from_path, ParsedCvFile};
use crate::services::settings_service::resolve_provider_runtime_config;
use crate::services::AppServices;

/// Structured profile prefill result returned for interactive user review before saving.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExtractedProfilePreview {
    pub profile: UserProfile,
    pub provider_used: String,
    pub warnings: Vec<String>,
}

/// Ensures legacy single-profile (`user_profile`) and v0.6.0 multilingual `general_cvs` records
/// are migrated seamlessly into `user_profiles` on first access without losing any data.
pub fn ensure_profiles_migrated(services: &AppServices) -> AppResult<()> {
    if !services.storage.list_profiles()?.is_empty() {
        return Ok(());
    }

    let legacy_profile = services.storage.get_profile()?;
    let general_cvs = services.storage.list_general_cvs()?;

    let now = Utc::now().to_rfc3339();
    let mut created_codes: HashSet<String> = HashSet::new();

    if legacy_profile.has_any_content() {
        let primary_gen = general_cvs
            .iter()
            .find(|g| g.is_primary)
            .or_else(|| general_cvs.first());

        let (primary_code, primary_name) = match primary_gen {
            Some(gen) => {
                let code = normalize_language_code(&gen.language_code, &gen.language_name);
                let name = if gen.language_name.trim().is_empty() {
                    default_language_name_for_code(&code)
                        .unwrap_or("English")
                        .to_string()
                } else {
                    gen.language_name.trim().to_string()
                };
                (code, name)
            }
            None => ("en".to_string(), "English".to_string()),
        };

        let mut profile_to_save = legacy_profile.clone();
        if profile_to_save.updated_at.trim().is_empty() {
            profile_to_save.updated_at = now.clone();
        }
        let updated_at = profile_to_save.updated_at.clone();

        let primary_record = ProfileRecord {
            id: Uuid::new_v4().to_string(),
            language_code: primary_code.clone(),
            language_name: primary_name,
            is_primary: true,
            profile: profile_to_save,
            created_at: updated_at.clone(),
            updated_at: updated_at.clone(),
        };
        services.storage.save_profile_record(&primary_record)?;
        created_codes.insert(primary_code.clone());

        if let Some(gen) = primary_gen {
            let mut updated_gen = gen.clone();
            if updated_gen.profile_updated_at.is_none() {
                updated_gen.profile_updated_at = Some(updated_at.clone());
                updated_gen.content_customized = has_excluded_cv_entries(&updated_gen.document);
                let _ = services.storage.save_general_cv(&updated_gen);
            }
        }

        // Seed any additional v0.6.0 translated General CV languages as full ProfileRecords
        // so existing multilingual users keep all translated content inside Profile seamlessly.
        for gen in &general_cvs {
            let code = normalize_language_code(&gen.language_code, &gen.language_name);
            if created_codes.contains(&code) {
                continue;
            }
            let name = if gen.language_name.trim().is_empty() {
                default_language_name_for_code(&code)
                    .unwrap_or(&code)
                    .to_string()
            } else {
                gen.language_name.trim().to_string()
            };

            let mut converted = user_profile_from_cv_document(&gen.document, Some(&legacy_profile));
            converted.updated_at = if gen.updated_at.trim().is_empty() {
                now.clone()
            } else {
                gen.updated_at.clone()
            };
            let converted_updated_at = converted.updated_at.clone();

            let lang_record = ProfileRecord {
                id: Uuid::new_v4().to_string(),
                language_code: code.clone(),
                language_name: name,
                is_primary: false,
                profile: converted,
                created_at: if gen.created_at.trim().is_empty() {
                    now.clone()
                } else {
                    gen.created_at.clone()
                },
                updated_at: converted_updated_at.clone(),
            };
            services.storage.save_profile_record(&lang_record)?;
            created_codes.insert(code);

            let mut updated_gen = gen.clone();
            updated_gen.profile_updated_at = Some(converted_updated_at);
            updated_gen.content_customized = has_excluded_cv_entries(&updated_gen.document);
            let _ = services.storage.save_general_cv(&updated_gen);
        }
    } else if !general_cvs.is_empty() {
        for (idx, gen) in general_cvs.iter().enumerate() {
            let code = normalize_language_code(&gen.language_code, &gen.language_name);
            if created_codes.contains(&code) {
                continue;
            }
            let name = if gen.language_name.trim().is_empty() {
                default_language_name_for_code(&code)
                    .unwrap_or(&code)
                    .to_string()
            } else {
                gen.language_name.trim().to_string()
            };

            let mut converted = user_profile_from_cv_document(&gen.document, None);
            converted.updated_at = if gen.updated_at.trim().is_empty() {
                now.clone()
            } else {
                gen.updated_at.clone()
            };
            let converted_updated_at = converted.updated_at.clone();
            let is_primary = gen.is_primary || (idx == 0 && created_codes.is_empty());

            let lang_record = ProfileRecord {
                id: Uuid::new_v4().to_string(),
                language_code: code.clone(),
                language_name: name,
                is_primary,
                profile: converted,
                created_at: if gen.created_at.trim().is_empty() {
                    now.clone()
                } else {
                    gen.created_at.clone()
                },
                updated_at: converted_updated_at.clone(),
            };
            services.storage.save_profile_record(&lang_record)?;
            created_codes.insert(code);
        }
    }

    Ok(())
}

/// Lists all saved language profiles (primary first, then most recently updated).
pub fn list_profiles(services: &AppServices) -> AppResult<Vec<ProfileRecord>> {
    ensure_profiles_migrated(services)?;
    services.storage.list_profiles()
}

/// Resolves the saved language profile matching `language_code` (or falls back to the primary profile).
pub fn resolve_profile_for_language(
    services: &AppServices,
    language_code: Option<&str>,
) -> AppResult<Option<ProfileRecord>> {
    ensure_profiles_migrated(services)?;
    let profiles = services.storage.list_profiles()?;
    if profiles.is_empty() {
        return Ok(None);
    }

    if let Some(raw_code) = language_code.map(str::trim).filter(|c| !c.is_empty()) {
        let normalized = normalize_language_code(raw_code, raw_code);
        if let Some(found) = profiles
            .iter()
            .find(|p| normalize_language_code(&p.language_code, &p.language_name) == normalized)
        {
            return Ok(Some(found.clone()));
        }
    }

    Ok(profiles
        .iter()
        .find(|p| p.is_primary)
        .or_else(|| profiles.first())
        .cloned())
}

/// Legacy single-profile getter returning the primary language profile (or empty default).
pub fn get_profile(services: &AppServices) -> AppResult<UserProfile> {
    ensure_profiles_migrated(services)?;
    if let Some(primary) = resolve_profile_for_language(services, None)? {
        return Ok(primary.profile);
    }
    services.storage.get_profile()
}

/// Legacy single-profile saver updating the primary language profile (or creating English primary).
pub fn save_profile(services: &AppServices, mut profile: UserProfile) -> AppResult<UserProfile> {
    ensure_profiles_migrated(services)?;
    let existing = services.storage.list_profiles()?;
    if let Some(primary) = existing.iter().find(|p| p.is_primary).or_else(|| existing.first()) {
        let saved = save_profile_version(
            services,
            ProfileRecordInput {
                id: Some(primary.id.clone()),
                language_code: primary.language_code.clone(),
                language_name: primary.language_name.clone(),
                is_primary: true,
                profile,
            },
        )?;
        Ok(saved.profile)
    } else {
        profile.sanitize();
        profile.validate()?;
        let saved = save_profile_version(
            services,
            ProfileRecordInput {
                id: None,
                language_code: "en".into(),
                language_name: "English".into(),
                is_primary: true,
                profile,
            },
        )?;
        Ok(saved.profile)
    }
}

/// Creates or updates a language-specific master profile encrypted at rest.
pub fn save_profile_version(
    services: &AppServices,
    input: ProfileRecordInput,
) -> AppResult<ProfileRecord> {
    ensure_profiles_migrated(services)?;

    let language_name = input.language_name.trim().to_string();
    if language_name.is_empty() {
        return Err(AppError::Validation(
            "Language name cannot be empty.".into(),
        ));
    }
    if language_name.chars().count() > 60 {
        return Err(AppError::Validation(
            "Language name must be 60 characters or fewer.".into(),
        ));
    }

    let language_code = normalize_language_code(&input.language_code, &language_name);

    let mut profile = input.profile;
    profile.sanitize();
    profile.validate()?;

    let now = Utc::now().to_rfc3339();
    profile.updated_at = now.clone();

    let existing_list = services.storage.list_profiles()?;
    let existing_record = input
        .id
        .as_deref()
        .map(str::trim)
        .filter(|id| !id.is_empty())
        .and_then(|id| existing_list.iter().find(|r| r.id == id).cloned());

    // Enforce one profile per language_code to keep Profile <-> General CV <-> Applications 1-to-1.
    let conflicting = existing_list.iter().find(|r| {
        normalize_language_code(&r.language_code, &r.language_name) == language_code
            && existing_record.as_ref().map(|e| e.id.as_str()) != Some(r.id.as_str())
    });
    if let Some(conflict) = conflicting {
        return Err(AppError::Validation(format!(
            "A profile for {} already exists. Switch to it to edit or delete it first.",
            conflict.language_name
        )));
    }

    let id = existing_record
        .as_ref()
        .map(|r| r.id.clone())
        .unwrap_or_else(|| Uuid::new_v4().to_string());
    let created_at = existing_record
        .as_ref()
        .map(|r| r.created_at.clone())
        .unwrap_or_else(|| now.clone());

    let make_primary = input.is_primary
        || existing_list.is_empty()
        || existing_record.as_ref().is_some_and(|r| r.is_primary);

    if make_primary {
        for mut other in existing_list.iter().cloned() {
            if other.id != id && other.is_primary {
                other.is_primary = false;
                services.storage.save_profile_record(&other)?;
            }
        }
    }

    let record = ProfileRecord {
        id,
        language_code: language_code.clone(),
        language_name: language_name.clone(),
        is_primary: make_primary,
        profile: profile.clone(),
        created_at,
        updated_at: now.clone(),
    };

    services.storage.save_profile_record(&record)?;

    // Keep legacy user_profile row mirrored with the primary profile for backward compatibility.
    if record.is_primary {
        let _ = services.storage.save_profile(&record.profile);
    }

    // If an existing profile was re-tagged to a different language (e.g. "en" -> "pt"),
    // carry over its paired General CV record when no General CV exists for the new code yet.
    if let Some(prev) = existing_record {
        let prev_code = normalize_language_code(&prev.language_code, &prev.language_name);
        if prev_code != language_code {
            let general_cvs = services.storage.list_general_cvs()?;
            let has_target_gen = general_cvs.iter().any(|g| {
                normalize_language_code(&g.language_code, &g.language_name) == language_code
            });
            if !has_target_gen {
                if let Some(mut old_gen) = general_cvs.into_iter().find(|g| {
                    normalize_language_code(&g.language_code, &g.language_name) == prev_code
                }) {
                    let old_preset = CvLabels::for_language_code(&prev_code);
                    let was_default_labels = old_gen.document.labels.is_none()
                        || old_gen.document.labels.as_ref().is_some_and(|l| {
                            old_preset
                                .as_ref()
                                .is_some_and(|preset| CvLabels::resolve(Some(l)) == *preset)
                        });
                    old_gen.language_code = language_code.clone();
                    old_gen.language_name = language_name;
                    old_gen.document.language = Some(language_code.clone());
                    if was_default_labels {
                        if let Some(new_preset) = CvLabels::for_language_code(&language_code) {
                            old_gen.document.labels = Some(new_preset);
                        }
                    }
                    old_gen.updated_at = now;
                    let _ = services.storage.save_general_cv(&old_gen);
                }
            }
        }
    }

    Ok(record)
}

/// Deletes a language profile and its paired General CV record (existing applications are untouched).
/// Always keeps at least one profile; promotes the next profile to primary if needed.
pub fn delete_profile_version(services: &AppServices, id: &str) -> AppResult<()> {
    ensure_profiles_migrated(services)?;
    let existing_list = services.storage.list_profiles()?;
    let target = existing_list
        .iter()
        .find(|p| p.id == id)
        .cloned()
        .ok_or_else(|| AppError::NotFound(format!("Profile '{id}' was not found.")))?;

    if existing_list.len() <= 1 {
        return Err(AppError::Validation(
            "You must keep at least one profile language.".into(),
        ));
    }

    let deleted = services.storage.delete_profile_record(id)?;
    if !deleted {
        return Err(AppError::NotFound(format!("Profile '{id}' was not found.")));
    }

    // Remove paired General CV for this language so no orphaned General CV remains.
    let target_code = normalize_language_code(&target.language_code, &target.language_name);
    let general_cvs = services.storage.list_general_cvs()?;
    for gen in general_cvs {
        if normalize_language_code(&gen.language_code, &gen.language_name) == target_code {
            let _ = crate::services::general_cv_service::delete_general_cv(services, &gen.id);
        }
    }

    if target.is_primary {
        let remaining = services.storage.list_profiles()?;
        if let Some(mut next_primary) = remaining.into_iter().next() {
            if !next_primary.is_primary {
                next_primary.is_primary = true;
                services.storage.save_profile_record(&next_primary)?;
            }
            let _ = services.storage.save_profile(&next_primary.profile);
        }
    }

    Ok(())
}

/// Translates a `UserProfile` into a target language using the configured AI provider while
/// strictly anchoring IDs, dates, companies, URLs, contact handles, and technologies.
pub async fn translate_profile(
    services: &AppServices,
    profile: UserProfile,
    target_language: String,
    target_language_code: Option<String>,
    suggested_labels: Option<CvLabels>,
    provider_id_override: Option<String>,
    on_progress: Option<crate::ai::provider::TranslationProgressCallback>,
) -> AppResult<TranslatedProfileResult> {
    let target_name = target_language.trim().to_string();
    if target_name.is_empty() {
        return Err(AppError::Validation(
            "Please select or enter a target language before translating.".into(),
        ));
    }

    let emit = |event: crate::ai::provider::TranslationProgressEvent| {
        if let Some(cb) = &on_progress {
            cb(event);
        }
    };

    emit(crate::ai::provider::TranslationProgressEvent {
        stage: "preparing".into(),
        message: format!("Preparing profile sections for {target_name}…"),
        detail: None,
        percent: 8,
        completed_sections: vec![],
    });

    let settings = services.storage.get_settings()?;
    let provider_id = provider_id_override
        .filter(|id| !id.trim().is_empty())
        .unwrap_or_else(|| settings.active_provider_id.clone());

    let provider = services.providers.get(&provider_id)?;
    let runtime_cfg = resolve_provider_runtime_config(services, &provider_id, &settings).await?;
    let provider_label = format!("{} ({})", provider.metadata().name, runtime_cfg.model);

    emit(crate::ai::provider::TranslationProgressEvent {
        stage: "connecting".into(),
        message: format!("Sending profile to {}…", provider.metadata().name),
        detail: Some(provider_label.clone()),
        percent: 14,
        completed_sections: vec![],
    });

    let normalized_code = target_language_code
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(ToString::to_string);

    let effective_suggested_labels = suggested_labels.or_else(|| {
        normalized_code
            .as_deref()
            .and_then(CvLabels::for_language_code)
    });

    let payload = profile_to_translation_payload(&profile, effective_suggested_labels.clone());

    let input = CvTranslationInput {
        document: payload.document,
        target_language: target_name.clone(),
        target_language_code: normalized_code,
        suggested_labels: effective_suggested_labels.clone(),
        experience_summaries: payload.experience_summaries,
        custom_item_summaries: payload.custom_item_summaries,
        skill_proficiencies: payload.skill_proficiencies,
        on_progress: on_progress.clone(),
    };

    let raw_translated = provider.translate_cv(&input, &runtime_cfg).await?;

    emit(crate::ai::provider::TranslationProgressEvent {
        stage: "verifying".into(),
        message: "Verifying dates, employers, and factual grounding…".into(),
        detail: Some(provider_label.clone()),
        percent: 94,
        completed_sections: vec![
            "Headers".into(),
            "Summary".into(),
            "Experience".into(),
            "Education".into(),
            "Skills".into(),
            "Languages".into(),
        ],
    });

    let (mut grounded_profile, resolved_labels) =
        ground_translated_profile(&profile, raw_translated, effective_suggested_labels.as_ref());
    grounded_profile.sanitize();

    emit(crate::ai::provider::TranslationProgressEvent {
        stage: "done".into(),
        message: "Translation ready".into(),
        detail: Some(provider_label.clone()),
        percent: 100,
        completed_sections: vec![
            "Headers".into(),
            "Summary".into(),
            "Experience".into(),
            "Education".into(),
            "Skills".into(),
            "Languages".into(),
            "Fact check".into(),
        ],
    });

    Ok(TranslatedProfileResult {
        profile: grounded_profile,
        suggested_labels: Some(resolved_labels),
        provider_used: provider_label,
    })
}

pub fn parse_cv_file_path(path: &str) -> AppResult<ParsedCvFile> {
    read_cv_file_from_path(path)
}

pub fn parse_cv_file_bytes(file_name: &str, bytes: &[u8]) -> AppResult<ParsedCvFile> {
    extract_text_from_cv_bytes(file_name, bytes)
}

pub async fn extract_profile_from_text(
    services: &AppServices,
    raw_text: String,
    file_name: Option<String>,
    provider_id_override: Option<String>,
) -> AppResult<ExtractedProfilePreview> {
    let trimmed = raw_text.trim();
    if trimmed.len() < 20 {
        return Err(AppError::Validation(
            "Please paste your CV text or upload a readable CV file first.".into(),
        ));
    }

    let settings = services.storage.get_settings()?;
    let provider_id = provider_id_override
        .filter(|id| !id.trim().is_empty())
        .unwrap_or_else(|| settings.active_provider_id.clone());

    let provider = services.providers.get(&provider_id)?;
    let runtime_cfg = resolve_provider_runtime_config(services, &provider_id, &settings).await?;

    let raw = provider
        .extract_profile(
            &ProfileExtractionInput {
                raw_text: trimmed.to_string(),
                file_name,
            },
            &runtime_cfg,
        )
        .await?;

    let profile = raw.into_user_profile();
    let mut warnings = Vec::new();

    if profile.contact.full_name.is_empty() && profile.contact.email.is_empty() {
        warnings.push("Contact details were not clearly detected - double-check your Contact tab after importing.".into());
    }
    if !profile.has_tailorable_content() {
        warnings.push("Few structured sections were detected. If this CV uses a complex layout, try an AI provider in Settings or review manually.".into());
    }

    Ok(ExtractedProfilePreview {
        profile,
        provider_used: format!("{} ({})", provider.metadata().name, runtime_cfg.model),
        warnings,
    })
}

fn has_excluded_cv_entries(doc: &CvDocument) -> bool {
    doc.experiences.iter().any(|e| !e.included)
        || doc.education.iter().any(|e| !e.included)
        || doc.skills.iter().any(|s| !s.included)
        || doc.languages.iter().any(|l| !l.included)
        || doc
            .custom_sections
            .iter()
            .any(|s| !s.included || s.items.iter().any(|i| !i.included))
}

struct ProfileTranslationPayload {
    document: CvDocument,
    experience_summaries: HashMap<String, String>,
    custom_item_summaries: HashMap<String, String>,
    skill_proficiencies: HashMap<String, String>,
}

fn profile_to_translation_payload(
    profile: &UserProfile,
    suggested_labels: Option<CvLabels>,
) -> ProfileTranslationPayload {
    let mut exp_summaries = HashMap::new();
    let mut custom_summaries = HashMap::new();
    let mut skill_proficiencies = HashMap::new();

    let experiences = profile
        .experiences
        .iter()
        .map(|exp| {
            if !exp.summary.trim().is_empty() {
                exp_summaries.insert(exp.id.clone(), exp.summary.clone());
            }
            TailoredExperience {
                source_id: exp.id.clone(),
                role: exp.role.clone(),
                company: exp.company.clone(),
                location: exp.location.clone(),
                start_date: exp.start_date.clone(),
                end_date: exp.end_date.clone(),
                current: exp.current,
                highlights: exp.highlights.clone(),
                included: true,
            }
        })
        .collect();

    let education = profile
        .education
        .iter()
        .map(|edu| TailoredEducation {
            source_id: edu.id.clone(),
            degree: edu.degree.clone(),
            field_of_study: edu.field_of_study.clone(),
            institution: edu.institution.clone(),
            location: edu.location.clone(),
            start_date: edu.start_date.clone(),
            end_date: edu.end_date.clone(),
            honors: edu.honors.clone(),
            highlights: edu.highlights.clone(),
            included: true,
        })
        .collect();

    let skills = profile
        .skills
        .iter()
        .map(|skill| {
            if let Some(prof) = skill.proficiency.as_deref().filter(|p| !p.trim().is_empty()) {
                skill_proficiencies.insert(skill.id.clone(), prof.to_string());
            }
            TailoredSkill {
                source_id: skill.id.clone(),
                name: skill.name.clone(),
                category: skill.category.clone(),
                included: true,
            }
        })
        .collect();

    let languages = profile
        .languages
        .iter()
        .map(|lang| TailoredLanguage {
            source_id: lang.id.clone(),
            name: lang.name.clone(),
            proficiency: lang.proficiency.clone(),
            included: true,
        })
        .collect();

    let custom_sections = profile
        .custom_sections
        .iter()
        .map(|sec| TailoredCustomSection {
            source_id: sec.id.clone(),
            title: sec.title.clone(),
            included: true,
            items: sec
                .items
                .iter()
                .map(|item| {
                    if !item.summary.trim().is_empty() {
                        custom_summaries.insert(item.id.clone(), item.summary.clone());
                    }
                    TailoredCustomSectionItem {
                        source_id: item.id.clone(),
                        title: item.title.clone(),
                        subtitle: item.subtitle.clone(),
                        location: item.location.clone(),
                        url: item.url.clone(),
                        start_date: item.start_date.clone(),
                        end_date: item.end_date.clone(),
                        current: item.current,
                        highlights: item.highlights.clone(),
                        included: true,
                    }
                })
                .collect(),
        })
        .collect();

    let document = CvDocument {
        contact: profile.contact.clone(),
        target_role: profile.contact.headline.clone(),
        summary: profile.summary.clone(),
        experiences,
        education,
        skills,
        languages,
        custom_sections,
        language: None,
        labels: suggested_labels,
    };

    ProfileTranslationPayload {
        document,
        experience_summaries: exp_summaries,
        custom_item_summaries: custom_summaries,
        skill_proficiencies,
    }
}

/// Converts a legacy v0.6.0 `GeneralCvRecord.document` back into a `UserProfile`,
/// preserving entry IDs and carrying over non-CV metadata (technologies, skill proficiency)
/// from the primary profile when matching IDs exist.
fn user_profile_from_cv_document(
    doc: &CvDocument,
    reference: Option<&UserProfile>,
) -> UserProfile {
    let ref_exp_by_id: HashMap<&str, &ExperienceItem> = reference
        .map(|r| r.experiences.iter().map(|e| (e.id.as_str(), e)).collect())
        .unwrap_or_default();
    let ref_skill_by_id: HashMap<&str, &SkillItem> = reference
        .map(|r| r.skills.iter().map(|s| (s.id.as_str(), s)).collect())
        .unwrap_or_default();
    let ref_custom_item_by_id: HashMap<&str, &CustomSectionItem> = reference
        .map(|r| {
            r.custom_sections
                .iter()
                .flat_map(|s| s.items.iter().map(|i| (i.id.as_str(), i)))
                .collect()
        })
        .unwrap_or_default();

    let mut contact: ContactInfo = doc.contact.clone();
    if contact.headline.trim().is_empty() && !doc.target_role.trim().is_empty() {
        contact.headline = doc.target_role.trim().to_string();
    }

    let experiences = doc
        .experiences
        .iter()
        .map(|e| {
            let ref_exp = ref_exp_by_id.get(e.source_id.as_str()).copied();
            ExperienceItem {
                id: if e.source_id.trim().is_empty() {
                    Uuid::new_v4().to_string()
                } else {
                    e.source_id.clone()
                },
                role: e.role.clone(),
                company: e.company.clone(),
                location: e.location.clone(),
                start_date: e.start_date.clone(),
                end_date: e.end_date.clone(),
                current: e.current,
                summary: String::new(),
                highlights: e.highlights.clone(),
                technologies: ref_exp
                    .map(|r| r.technologies.clone())
                    .unwrap_or_default(),
            }
        })
        .collect();

    let education = doc
        .education
        .iter()
        .map(|e| EducationItem {
            id: if e.source_id.trim().is_empty() {
                Uuid::new_v4().to_string()
            } else {
                e.source_id.clone()
            },
            degree: e.degree.clone(),
            field_of_study: e.field_of_study.clone(),
            institution: e.institution.clone(),
            location: e.location.clone(),
            start_date: e.start_date.clone(),
            end_date: e.end_date.clone(),
            honors: e.honors.clone(),
            highlights: e.highlights.clone(),
        })
        .collect();

    let skills = doc
        .skills
        .iter()
        .map(|s| {
            let ref_skill = ref_skill_by_id.get(s.source_id.as_str()).copied();
            SkillItem {
                id: if s.source_id.trim().is_empty() {
                    Uuid::new_v4().to_string()
                } else {
                    s.source_id.clone()
                },
                name: s.name.clone(),
                category: s.category.clone(),
                proficiency: ref_skill.and_then(|r| r.proficiency.clone()),
            }
        })
        .collect();

    let languages = doc
        .languages
        .iter()
        .map(|l| LanguageItem {
            id: if l.source_id.trim().is_empty() {
                Uuid::new_v4().to_string()
            } else {
                l.source_id.clone()
            },
            name: l.name.clone(),
            proficiency: l.proficiency.clone(),
        })
        .collect();

    let custom_sections = doc
        .custom_sections
        .iter()
        .map(|sec| CustomSection {
            id: if sec.source_id.trim().is_empty() {
                Uuid::new_v4().to_string()
            } else {
                sec.source_id.clone()
            },
            title: sec.title.clone(),
            items: sec
                .items
                .iter()
                .map(|item| {
                    let ref_item = ref_custom_item_by_id.get(item.source_id.as_str()).copied();
                    CustomSectionItem {
                        id: if item.source_id.trim().is_empty() {
                            Uuid::new_v4().to_string()
                        } else {
                            item.source_id.clone()
                        },
                        title: item.title.clone(),
                        subtitle: item.subtitle.clone(),
                        location: item.location.clone(),
                        url: item.url.clone(),
                        start_date: item.start_date.clone(),
                        end_date: item.end_date.clone(),
                        current: item.current,
                        summary: String::new(),
                        highlights: item.highlights.clone(),
                        technologies: ref_item
                            .map(|r| r.technologies.clone())
                            .unwrap_or_default(),
                    }
                })
                .collect(),
        })
        .collect();

    let mut profile = UserProfile {
        contact,
        summary: doc.summary.clone(),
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

#[cfg(test)]
mod tests {
    use std::sync::Arc;

    use tempfile::tempdir;

    use super::*;
    use crate::ai::registry::ProviderRegistry;
    use crate::auth::registry::OAuthProviderRegistry;
    use crate::domain::cv::{GeneralCvInput, DEFAULT_LAYOUT_ID};
    use crate::domain::settings::PageSize;
    use crate::pdf::registry::PdfLayoutRegistry;
    use crate::security::secrets::InMemorySecretStore;
    use crate::services::general_cv_service;
    use crate::storage::sqlite::SqliteRepository;

    fn test_services() -> AppServices {
        let dir = tempdir().unwrap();
        let db_path = dir.path().join("paperpuff.db");
        std::mem::forget(dir);
        let secrets: Arc<dyn crate::security::secrets::SecretStore> =
            Arc::new(InMemorySecretStore::new());
        let storage: Arc<dyn crate::storage::repository::StorageRepository> =
            Arc::new(SqliteRepository::open(db_path, &secrets).unwrap());
        AppServices::new(
            storage,
            secrets,
            Arc::new(ProviderRegistry::with_defaults()),
            Arc::new(OAuthProviderRegistry::with_defaults()),
            Arc::new(PdfLayoutRegistry::with_defaults()),
        )
    }

    fn sample_en_profile() -> UserProfile {
        UserProfile {
            contact: ContactInfo {
                full_name: "Inês Ferreira".into(),
                headline: "Senior Software Engineer".into(),
                email: "ines@example.com".into(),
                location: "Lisbon, Portugal".into(),
                ..Default::default()
            },
            summary: "Product-focused engineer.".into(),
            experiences: vec![ExperienceItem {
                id: "exp-1".into(),
                role: "Senior Software Engineer".into(),
                company: "Atlantic Labs".into(),
                location: "Lisbon".into(),
                start_date: "2023-01".into(),
                end_date: None,
                current: true,
                summary: "Leading desktop architecture.".into(),
                highlights: vec!["Shipped encrypted storage.".into()],
                technologies: vec!["Rust".into(), "TypeScript".into()],
            }],
            education: vec![],
            skills: vec![SkillItem {
                id: "sk-1".into(),
                name: "Rust".into(),
                category: "Languages".into(),
                proficiency: Some("Expert".into()),
            }],
            languages: vec![LanguageItem {
                id: "lang-1".into(),
                name: "Portuguese".into(),
                proficiency: "Native".into(),
            }],
            custom_sections: vec![],
            updated_at: "2026-12-20T10:00:00Z".into(),
        }
    }

    #[test]
    fn migrates_legacy_profile_and_v06_general_cvs_without_data_loss() {
        let services = test_services();

        // Simulate v0.6.0 state: single user_profile + translated Portuguese General CV.
        services.storage.save_profile(&sample_en_profile()).unwrap();
        general_cv_service::save_general_cv(
            &services,
            GeneralCvInput {
                id: None,
                language_code: "en".into(),
                language_name: "English".into(),
                is_primary: true,
                document: CvDocument {
                    target_role: "Senior Software Engineer".into(),
                    language: Some("en".into()),
                    ..Default::default()
                },
                layout_id: DEFAULT_LAYOUT_ID.into(),
                page_size: PageSize::A4,
                content_customized: false,
                profile_updated_at: None,
            },
        )
        .unwrap();
        general_cv_service::save_general_cv(
            &services,
            GeneralCvInput {
                id: None,
                language_code: "pt".into(),
                language_name: "Português".into(),
                is_primary: false,
                document: CvDocument {
                    contact: ContactInfo {
                        full_name: "Inês Ferreira".into(),
                        email: "ines@example.com".into(),
                        location: "Lisboa, Portugal".into(),
                        ..Default::default()
                    },
                    target_role: "Engenheira de Software Sénior".into(),
                    summary: "Engenheira focada em produto.".into(),
                    experiences: vec![TailoredExperience {
                        source_id: "exp-1".into(),
                        role: "Engenheira de Software Sénior".into(),
                        company: "Atlantic Labs".into(),
                        location: "Lisboa".into(),
                        start_date: "2023-01".into(),
                        end_date: None,
                        current: true,
                        highlights: vec!["Lançou armazenamento encriptado.".into()],
                        included: true,
                    }],
                    skills: vec![TailoredSkill {
                        source_id: "sk-1".into(),
                        name: "Rust".into(),
                        category: "Linguagens".into(),
                        included: true,
                    }],
                    language: Some("pt".into()),
                    labels: CvLabels::for_language_code("pt"),
                    ..Default::default()
                },
                layout_id: DEFAULT_LAYOUT_ID.into(),
                page_size: PageSize::A4,
                content_customized: false,
                profile_updated_at: None,
            },
        )
        .unwrap();

        let migrated = list_profiles(&services).unwrap();
        assert_eq!(migrated.len(), 2);

        let en = migrated.iter().find(|p| p.language_code == "en").unwrap();
        assert!(en.is_primary);
        assert_eq!(en.profile.contact.headline, "Senior Software Engineer");

        let pt = migrated.iter().find(|p| p.language_code == "pt").unwrap();
        assert!(!pt.is_primary);
        assert_eq!(pt.profile.contact.headline, "Engenheira de Software Sénior");
        // Technologies and skill proficiency carried over from primary profile by ID!
        assert_eq!(pt.profile.experiences[0].technologies, vec!["Rust", "TypeScript"]);
        assert_eq!(pt.profile.skills[0].proficiency.as_deref(), Some("Expert"));
    }

    #[test]
    fn enforces_unique_language_and_deletes_paired_general_cv_and_promotes_primary() {
        let services = test_services();

        let en = save_profile_version(
            &services,
            ProfileRecordInput {
                id: None,
                language_code: "en".into(),
                language_name: "English".into(),
                is_primary: true,
                profile: sample_en_profile(),
            },
        )
        .unwrap();
        assert!(en.is_primary);

        // Duplicate language rejected
        let dup = save_profile_version(
            &services,
            ProfileRecordInput {
                id: None,
                language_code: "en".into(),
                language_name: "English".into(),
                is_primary: false,
                profile: sample_en_profile(),
            },
        );
        assert!(dup.is_err());

        let mut pt_profile = sample_en_profile();
        pt_profile.contact.headline = "Engenheira de Software".into();
        let pt = save_profile_version(
            &services,
            ProfileRecordInput {
                id: None,
                language_code: "pt".into(),
                language_name: "Português".into(),
                is_primary: false,
                profile: pt_profile,
            },
        )
        .unwrap();
        assert!(!pt.is_primary);

        general_cv_service::save_general_cv(
            &services,
            GeneralCvInput {
                id: None,
                language_code: "en".into(),
                language_name: "English".into(),
                is_primary: true,
                document: CvDocument::default(),
                layout_id: DEFAULT_LAYOUT_ID.into(),
                page_size: PageSize::A4,
                content_customized: false,
                profile_updated_at: None,
            },
        )
        .unwrap();

        // Deleting primary English profile removes paired English General CV and promotes Portuguese.
        delete_profile_version(&services, &en.id).unwrap();
        let remaining = list_profiles(&services).unwrap();
        assert_eq!(remaining.len(), 1);
        assert_eq!(remaining[0].id, pt.id);
        assert!(remaining[0].is_primary);
        assert!(general_cv_service::list_general_cvs(&services).unwrap().is_empty());

        // Cannot delete the final remaining profile.
        assert!(delete_profile_version(&services, &pt.id).is_err());
    }
}
