use std::collections::{HashMap, HashSet};

use crate::ai::provider::RawTailoredCvOutput;
use crate::domain::cv::{
    CvDocument, GroundingReport, TailoredCustomSection, TailoredCustomSectionItem,
    TailoredEducation, TailoredExperience, TailoredLanguage, TailoredSkill,
};
use crate::domain::job::JobPosting;
use crate::domain::profile::UserProfile;

/// Hard anti-hallucination post-processor.
///
/// Guarantees that every experience, education entry, skill, language, and immutable factual field
/// (company, role, dates, institution, degree, proficiency) in the final `CvDocument` is strictly
/// anchored to an existing record in the user's saved `UserProfile`. Any ungrounded items emitted
/// by an LLM are rejected and recorded transparently in `GroundingReport.integrity_notes`.
pub fn ground_tailored_cv(
    profile: &UserProfile,
    job: &JobPosting,
    raw: RawTailoredCvOutput,
) -> (CvDocument, GroundingReport) {
    let mut integrity_notes: Vec<String> = Vec::new();
    let mut verified_source_count: usize = 0;

    // 1. Anchor experiences strictly to profile.experiences by ID.
    let exp_by_id: HashMap<&str, _> = profile
        .experiences
        .iter()
        .map(|e| (e.id.as_str(), e))
        .collect();
    let mut seen_exp_ids: HashSet<String> = HashSet::new();
    let mut experiences: Vec<TailoredExperience> = Vec::new();

    for candidate in raw.experiences {
        let Some(source) = exp_by_id.get(candidate.source_id.as_str()) else {
            integrity_notes.push(format!(
                "Removed unverified experience reference '{}' not found in your saved profile.",
                candidate.source_id
            ));
            continue;
        };

        if !seen_exp_ids.insert(source.id.clone()) {
            continue;
        }

        let cleaned_highlights: Vec<String> = candidate
            .highlights
            .into_iter()
            .map(|h| h.trim().to_string())
            .filter(|h| !h.is_empty())
            .collect();

        let highlights = if !cleaned_highlights.is_empty() {
            cleaned_highlights
        } else if !source.highlights.is_empty() {
            source.highlights.clone()
        } else if !source.summary.trim().is_empty() {
            vec![source.summary.clone()]
        } else {
            Vec::new()
        };

        if candidate.included {
            verified_source_count += 1;
        }

        // Immutable facts are always sourced verbatim from the user's master profile.
        experiences.push(TailoredExperience {
            source_id: source.id.clone(),
            role: source.role.clone(),
            company: source.company.clone(),
            location: source.location.clone(),
            start_date: source.start_date.clone(),
            end_date: source.end_date.clone(),
            current: source.current,
            highlights,
            included: candidate.included,
        });
    }

    // Preserve any saved profile experiences omitted by the provider as toggleable (`included: false`).
    let any_included_exp = experiences.iter().any(|e| e.included);
    for source in &profile.experiences {
        if !seen_exp_ids.contains(&source.id) {
            let include_fallback = !any_included_exp;
            if include_fallback {
                verified_source_count += 1;
            }
            let highlights = if !source.highlights.is_empty() {
                source.highlights.clone()
            } else if !source.summary.trim().is_empty() {
                vec![source.summary.clone()]
            } else {
                Vec::new()
            };
            experiences.push(TailoredExperience {
                source_id: source.id.clone(),
                role: source.role.clone(),
                company: source.company.clone(),
                location: source.location.clone(),
                start_date: source.start_date.clone(),
                end_date: source.end_date.clone(),
                current: source.current,
                highlights,
                included: include_fallback,
            });
        }
    }

    // 2. Anchor education strictly to profile.education by ID.
    let edu_by_id: HashMap<&str, _> = profile
        .education
        .iter()
        .map(|e| (e.id.as_str(), e))
        .collect();
    let mut seen_edu_ids: HashSet<String> = HashSet::new();
    let mut education: Vec<TailoredEducation> = Vec::new();

    for candidate in raw.education {
        let Some(source) = edu_by_id.get(candidate.source_id.as_str()) else {
            integrity_notes.push(format!(
                "Removed unverified education reference '{}' not found in your saved profile.",
                candidate.source_id
            ));
            continue;
        };

        if !seen_edu_ids.insert(source.id.clone()) {
            continue;
        }

        let cleaned_highlights: Vec<String> = candidate
            .highlights
            .into_iter()
            .map(|h| h.trim().to_string())
            .filter(|h| !h.is_empty())
            .collect();

        let highlights = if !cleaned_highlights.is_empty() {
            cleaned_highlights
        } else {
            source.highlights.clone()
        };

        if candidate.included {
            verified_source_count += 1;
        }

        education.push(TailoredEducation {
            source_id: source.id.clone(),
            degree: source.degree.clone(),
            field_of_study: source.field_of_study.clone(),
            institution: source.institution.clone(),
            location: source.location.clone(),
            start_date: source.start_date.clone(),
            end_date: source.end_date.clone(),
            honors: source.honors.clone(),
            highlights,
            included: candidate.included,
        });
    }

    let any_included_edu = education.iter().any(|e| e.included);
    for source in &profile.education {
        if !seen_edu_ids.contains(&source.id) {
            let include_fallback = !any_included_edu;
            if include_fallback {
                verified_source_count += 1;
            }
            education.push(TailoredEducation {
                source_id: source.id.clone(),
                degree: source.degree.clone(),
                field_of_study: source.field_of_study.clone(),
                institution: source.institution.clone(),
                location: source.location.clone(),
                start_date: source.start_date.clone(),
                end_date: source.end_date.clone(),
                honors: source.honors.clone(),
                highlights: source.highlights.clone(),
                included: include_fallback,
            });
        }
    }

    // 3. Anchor skills strictly to profile.skills (by ID, or exact saved name fallback).
    let skill_by_id: HashMap<&str, _> = profile.skills.iter().map(|s| (s.id.as_str(), s)).collect();
    let skill_by_name: HashMap<String, _> = profile
        .skills
        .iter()
        .map(|s| (s.name.to_ascii_lowercase(), s))
        .collect();
    let mut seen_skill_ids: HashSet<String> = HashSet::new();
    let mut skills: Vec<TailoredSkill> = Vec::new();

    for raw_ref in raw.selected_skill_ids {
        let trimmed = raw_ref.trim();
        let matched = skill_by_id
            .get(trimmed)
            .copied()
            .or_else(|| skill_by_name.get(&trimmed.to_ascii_lowercase()).copied());

        let Some(source) = matched else {
            if !trimmed.is_empty() {
                integrity_notes.push(format!(
                    "Blocked unverified skill '{}' because it is not in your saved profile.",
                    trimmed
                ));
            }
            continue;
        };

        if seen_skill_ids.insert(source.id.clone()) {
            verified_source_count += 1;
            skills.push(TailoredSkill {
                source_id: source.id.clone(),
                name: source.name.clone(),
                category: source.category.clone(),
                included: true,
            });
        }
    }

    let any_included_skill = !skills.is_empty();
    for source in &profile.skills {
        if !seen_skill_ids.contains(&source.id) {
            let include_fallback = !any_included_skill;
            if include_fallback {
                verified_source_count += 1;
            }
            skills.push(TailoredSkill {
                source_id: source.id.clone(),
                name: source.name.clone(),
                category: source.category.clone(),
                included: include_fallback,
            });
        }
    }

    // 4. Anchor languages strictly to profile.languages.
    let lang_by_id: HashMap<&str, _> = profile
        .languages
        .iter()
        .map(|l| (l.id.as_str(), l))
        .collect();
    let lang_by_name: HashMap<String, _> = profile
        .languages
        .iter()
        .map(|l| (l.name.to_ascii_lowercase(), l))
        .collect();
    let mut seen_lang_ids: HashSet<String> = HashSet::new();
    let mut languages: Vec<TailoredLanguage> = Vec::new();

    for raw_ref in raw.selected_language_ids {
        let trimmed = raw_ref.trim();
        let matched = lang_by_id
            .get(trimmed)
            .copied()
            .or_else(|| lang_by_name.get(&trimmed.to_ascii_lowercase()).copied());

        let Some(source) = matched else {
            if !trimmed.is_empty() {
                integrity_notes.push(format!(
                    "Blocked unverified language '{}' because it is not in your saved profile.",
                    trimmed
                ));
            }
            continue;
        };

        if seen_lang_ids.insert(source.id.clone()) {
            verified_source_count += 1;
            languages.push(TailoredLanguage {
                source_id: source.id.clone(),
                name: source.name.clone(),
                proficiency: source.proficiency.clone(),
                included: true,
            });
        }
    }

    for source in &profile.languages {
        if !seen_lang_ids.contains(&source.id) {
            verified_source_count += 1;
            languages.push(TailoredLanguage {
                source_id: source.id.clone(),
                name: source.name.clone(),
                proficiency: source.proficiency.clone(),
                included: true,
            });
        }
    }

    // 5. Anchor custom sections and items strictly to profile.custom_sections by ID.
    let section_by_id: HashMap<&str, _> = profile
        .custom_sections
        .iter()
        .map(|s| (s.id.as_str(), s))
        .collect();
    let mut seen_section_ids: HashSet<String> = HashSet::new();
    let mut custom_sections: Vec<TailoredCustomSection> = Vec::new();

    for candidate_sec in raw.custom_sections {
        let Some(source_sec) = section_by_id.get(candidate_sec.source_id.as_str()) else {
            integrity_notes.push(format!(
                "Removed unverified custom section reference '{}' not found in your saved profile.",
                candidate_sec.source_id
            ));
            continue;
        };

        if !seen_section_ids.insert(source_sec.id.clone()) {
            continue;
        }

        let item_by_id: HashMap<&str, _> = source_sec
            .items
            .iter()
            .map(|item| (item.id.as_str(), item))
            .collect();
        let mut seen_item_ids: HashSet<String> = HashSet::new();
        let mut items: Vec<TailoredCustomSectionItem> = Vec::new();

        for candidate_item in candidate_sec.items {
            let Some(source_item) = item_by_id.get(candidate_item.source_id.as_str()) else {
                integrity_notes.push(format!(
                    "Removed unverified item reference '{}' in '{}' not found in your saved profile.",
                    candidate_item.source_id, source_sec.title
                ));
                continue;
            };

            if !seen_item_ids.insert(source_item.id.clone()) {
                continue;
            }

            let cleaned_highlights: Vec<String> = candidate_item
                .highlights
                .into_iter()
                .map(|h| h.trim().to_string())
                .filter(|h| !h.is_empty())
                .collect();

            let highlights = if !cleaned_highlights.is_empty() {
                cleaned_highlights
            } else if !source_item.highlights.is_empty() {
                source_item.highlights.clone()
            } else if !source_item.summary.trim().is_empty() {
                vec![source_item.summary.clone()]
            } else {
                Vec::new()
            };

            if candidate_sec.included && candidate_item.included {
                verified_source_count += 1;
            }

            items.push(TailoredCustomSectionItem {
                source_id: source_item.id.clone(),
                title: source_item.title.clone(),
                subtitle: source_item.subtitle.clone(),
                location: source_item.location.clone(),
                url: source_item.url.clone(),
                start_date: source_item.start_date.clone(),
                end_date: source_item.end_date.clone(),
                current: source_item.current,
                highlights,
                included: candidate_item.included,
            });
        }

        // Preserve any saved items in this section omitted by the provider as toggleable.
        let any_included_item = items.iter().any(|i| i.included);
        for source_item in &source_sec.items {
            if !seen_item_ids.contains(&source_item.id) {
                let include_fallback = candidate_sec.included && !any_included_item;
                if include_fallback {
                    verified_source_count += 1;
                }
                let highlights = if !source_item.highlights.is_empty() {
                    source_item.highlights.clone()
                } else if !source_item.summary.trim().is_empty() {
                    vec![source_item.summary.clone()]
                } else {
                    Vec::new()
                };
                items.push(TailoredCustomSectionItem {
                    source_id: source_item.id.clone(),
                    title: source_item.title.clone(),
                    subtitle: source_item.subtitle.clone(),
                    location: source_item.location.clone(),
                    url: source_item.url.clone(),
                    start_date: source_item.start_date.clone(),
                    end_date: source_item.end_date.clone(),
                    current: source_item.current,
                    highlights,
                    included: include_fallback,
                });
            }
        }

        custom_sections.push(TailoredCustomSection {
            source_id: source_sec.id.clone(),
            title: source_sec.title.clone(),
            items,
            included: candidate_sec.included,
        });
    }

    // Preserve any saved custom sections omitted by the provider (included as fallback if provider returned none).
    let any_included_custom = custom_sections.iter().any(|s| s.included);
    for source_sec in &profile.custom_sections {
        if !seen_section_ids.contains(&source_sec.id) {
            let include_fallback = !any_included_custom && !source_sec.items.is_empty();
            let items: Vec<TailoredCustomSectionItem> = source_sec
                .items
                .iter()
                .map(|source_item| {
                    if include_fallback {
                        verified_source_count += 1;
                    }
                    let highlights = if !source_item.highlights.is_empty() {
                        source_item.highlights.clone()
                    } else if !source_item.summary.trim().is_empty() {
                        vec![source_item.summary.clone()]
                    } else {
                        Vec::new()
                    };
                    TailoredCustomSectionItem {
                        source_id: source_item.id.clone(),
                        title: source_item.title.clone(),
                        subtitle: source_item.subtitle.clone(),
                        location: source_item.location.clone(),
                        url: source_item.url.clone(),
                        start_date: source_item.start_date.clone(),
                        end_date: source_item.end_date.clone(),
                        current: source_item.current,
                        highlights,
                        included: include_fallback,
                    }
                })
                .collect();

            custom_sections.push(TailoredCustomSection {
                source_id: source_sec.id.clone(),
                title: source_sec.title.clone(),
                items,
                included: include_fallback,
            });
        }
    }

    let target_role = if !raw.target_role.trim().is_empty() {
        raw.target_role.trim().to_string()
    } else if !profile.contact.headline.trim().is_empty() {
        profile.contact.headline.clone()
    } else {
        job.title.clone()
    };

    let summary = if !raw.summary.trim().is_empty() {
        raw.summary.trim().to_string()
    } else {
        profile.summary.clone()
    };

    if integrity_notes.is_empty() {
        integrity_notes.push(
            "All experiences, custom sections, education, skills, and languages are anchored directly to your saved profile."
                .into(),
        );
    }

    let doc = CvDocument {
        contact: profile.contact.clone(),
        target_role,
        summary,
        experiences,
        education,
        skills,
        languages,
        custom_sections,
        language: None,
        labels: None,
    };

    let report = GroundingReport {
        matched_strengths: clean_string_list(raw.matched_strengths),
        missing_requirements: clean_string_list(raw.missing_requirements),
        integrity_notes,
        verified_source_count,
    };

    (doc, report)
}

/// Anchors an AI-translated `RawTranslatedCv` back to the source document so that no entries,
/// `sourceId`s, dates, contact details, URLs, or `included` flags can ever be fabricated,
/// dropped, or corrupted during translation.
pub fn ground_translated_cv(
    original: &CvDocument,
    translated: crate::ai::provider::RawTranslatedCv,
    target_language: &str,
    suggested_labels: Option<&crate::domain::cv::CvLabels>,
) -> CvDocument {
    let pick = |candidate: &str, fallback: &str| -> String {
        let trimmed = candidate.trim();
        if trimmed.is_empty() {
            fallback.to_string()
        } else {
            trimmed.to_string()
        }
    };

    let pick_highlights = |candidate: &[String], fallback: &[String]| -> Vec<String> {
        let cleaned: Vec<String> = candidate
            .iter()
            .map(|h| h.trim().to_string())
            .filter(|h| !h.is_empty())
            .collect();
        if cleaned.is_empty() {
            fallback.to_vec()
        } else {
            cleaned
        }
    };

    let exp_map: HashMap<&str, &crate::ai::provider::RawTranslatedExperience> = translated
        .experiences
        .iter()
        .map(|e| (e.source_id.as_str(), e))
        .collect();
    let experiences: Vec<TailoredExperience> = original
        .experiences
        .iter()
        .map(|orig| {
            if let Some(tr) = exp_map.get(orig.source_id.as_str()) {
                TailoredExperience {
                    source_id: orig.source_id.clone(),
                    role: pick(&tr.role, &orig.role),
                    company: orig.company.clone(),
                    location: pick(&tr.location, &orig.location),
                    start_date: orig.start_date.clone(),
                    end_date: orig.end_date.clone(),
                    current: orig.current,
                    highlights: pick_highlights(&tr.highlights, &orig.highlights),
                    included: orig.included,
                }
            } else {
                orig.clone()
            }
        })
        .collect();

    let edu_map: HashMap<&str, &crate::ai::provider::RawTranslatedEducation> = translated
        .education
        .iter()
        .map(|e| (e.source_id.as_str(), e))
        .collect();
    let education: Vec<TailoredEducation> = original
        .education
        .iter()
        .map(|orig| {
            if let Some(tr) = edu_map.get(orig.source_id.as_str()) {
                TailoredEducation {
                    source_id: orig.source_id.clone(),
                    degree: pick(&tr.degree, &orig.degree),
                    field_of_study: pick(&tr.field_of_study, &orig.field_of_study),
                    institution: pick(&tr.institution, &orig.institution),
                    location: pick(&tr.location, &orig.location),
                    start_date: orig.start_date.clone(),
                    end_date: orig.end_date.clone(),
                    honors: pick(&tr.honors, &orig.honors),
                    highlights: pick_highlights(&tr.highlights, &orig.highlights),
                    included: orig.included,
                }
            } else {
                orig.clone()
            }
        })
        .collect();

    let skill_map: HashMap<&str, &crate::ai::provider::RawTranslatedSkill> = translated
        .skills
        .iter()
        .map(|s| (s.source_id.as_str(), s))
        .collect();
    let skills: Vec<TailoredSkill> = original
        .skills
        .iter()
        .map(|orig| {
            if let Some(tr) = skill_map.get(orig.source_id.as_str()) {
                TailoredSkill {
                    source_id: orig.source_id.clone(),
                    name: pick(&tr.name, &orig.name),
                    category: pick(&tr.category, &orig.category),
                    included: orig.included,
                }
            } else {
                orig.clone()
            }
        })
        .collect();

    let lang_map: HashMap<&str, &crate::ai::provider::RawTranslatedLanguage> = translated
        .languages
        .iter()
        .map(|l| (l.source_id.as_str(), l))
        .collect();
    let languages: Vec<TailoredLanguage> = original
        .languages
        .iter()
        .map(|orig| {
            if let Some(tr) = lang_map.get(orig.source_id.as_str()) {
                TailoredLanguage {
                    source_id: orig.source_id.clone(),
                    name: pick(&tr.name, &orig.name),
                    proficiency: pick(&tr.proficiency, &orig.proficiency),
                    included: orig.included,
                }
            } else {
                orig.clone()
            }
        })
        .collect();

    let custom_map: HashMap<&str, &crate::ai::provider::RawTranslatedCustomSection> = translated
        .custom_sections
        .iter()
        .map(|s| (s.source_id.as_str(), s))
        .collect();
    let custom_sections: Vec<TailoredCustomSection> = original
        .custom_sections
        .iter()
        .map(|orig_sec| {
            let tr_sec = custom_map.get(orig_sec.source_id.as_str()).copied();
            let item_map: HashMap<&str, &crate::ai::provider::RawTranslatedCustomSectionItem> =
                tr_sec
                    .map(|s| s.items.iter().map(|i| (i.source_id.as_str(), i)).collect())
                    .unwrap_or_default();

            let items = orig_sec
                .items
                .iter()
                .map(|orig_item| {
                    if let Some(tr_item) = item_map.get(orig_item.source_id.as_str()) {
                        TailoredCustomSectionItem {
                            source_id: orig_item.source_id.clone(),
                            title: pick(&tr_item.title, &orig_item.title),
                            subtitle: pick(&tr_item.subtitle, &orig_item.subtitle),
                            location: pick(&tr_item.location, &orig_item.location),
                            url: orig_item.url.clone(),
                            start_date: orig_item.start_date.clone(),
                            end_date: orig_item.end_date.clone(),
                            current: orig_item.current,
                            highlights: pick_highlights(&tr_item.highlights, &orig_item.highlights),
                            included: orig_item.included,
                        }
                    } else {
                        orig_item.clone()
                    }
                })
                .collect();

            TailoredCustomSection {
                source_id: orig_sec.source_id.clone(),
                title: tr_sec
                    .map(|s| pick(&s.title, &orig_sec.title))
                    .unwrap_or_else(|| orig_sec.title.clone()),
                items,
                included: orig_sec.included,
            }
        })
        .collect();

    let mut contact = original.contact.clone();
    let tr_location = if !translated.contact_location.trim().is_empty() {
        translated.contact_location.trim()
    } else {
        translated
            .contact
            .as_ref()
            .map(|c| c.location.trim())
            .unwrap_or("")
    };
    if !original.contact.location.trim().is_empty() && !tr_location.is_empty() {
        contact.location = tr_location.to_string();
    }
    let tr_headline = if !translated.contact_headline.trim().is_empty() {
        translated.contact_headline.trim()
    } else {
        translated
            .contact
            .as_ref()
            .map(|c| c.headline.trim())
            .unwrap_or("")
    };
    if !original.contact.headline.trim().is_empty() && !tr_headline.is_empty() {
        contact.headline = tr_headline.to_string();
    }

    let fallback_labels = crate::domain::cv::CvLabels::resolve(suggested_labels);
    let resolved_labels = match translated.labels {
        Some(tr_labels) => crate::domain::cv::CvLabels {
            profile: pick(&tr_labels.profile, &fallback_labels.profile),
            experience: pick(&tr_labels.experience, &fallback_labels.experience),
            education: pick(&tr_labels.education, &fallback_labels.education),
            skills: pick(&tr_labels.skills, &fallback_labels.skills),
            languages: pick(&tr_labels.languages, &fallback_labels.languages),
            contact: pick(&tr_labels.contact, &fallback_labels.contact),
            present: pick(&tr_labels.present, &fallback_labels.present),
            core_skills: pick(&tr_labels.core_skills, &fallback_labels.core_skills),
        },
        None => fallback_labels,
    };

    let target_lang = target_language.trim();
    CvDocument {
        contact,
        target_role: if original.target_role.trim().is_empty() {
            String::new()
        } else {
            pick(&translated.target_role, &original.target_role)
        },
        summary: if original.summary.trim().is_empty() {
            String::new()
        } else {
            pick(&translated.summary, &original.summary)
        },
        experiences,
        education,
        skills,
        languages,
        custom_sections,
        language: if target_lang.is_empty() {
            original.language.clone()
        } else {
            Some(target_lang.to_string())
        },
        labels: Some(resolved_labels),
    }
}

/// Anchors an AI-translated `RawTranslatedCv` back to a source `UserProfile` so that no entries,
/// IDs, dates, companies, contact links, URLs, or technologies can ever be invented, dropped, or
/// corrupted when creating or translating a language-specific Profile.
pub fn ground_translated_profile(
    original: &UserProfile,
    translated: crate::ai::provider::RawTranslatedCv,
    suggested_labels: Option<&crate::domain::cv::CvLabels>,
) -> (UserProfile, crate::domain::cv::CvLabels) {
    let pick = |candidate: &str, fallback: &str| -> String {
        let trimmed = candidate.trim();
        if trimmed.is_empty() {
            fallback.to_string()
        } else {
            trimmed.to_string()
        }
    };

    let pick_highlights = |candidate: &[String], fallback: &[String]| -> Vec<String> {
        let cleaned: Vec<String> = candidate
            .iter()
            .map(|h| h.trim().to_string())
            .filter(|h| !h.is_empty())
            .collect();
        if cleaned.is_empty() {
            fallback.to_vec()
        } else {
            cleaned
        }
    };

    let exp_map: HashMap<&str, &crate::ai::provider::RawTranslatedExperience> = translated
        .experiences
        .iter()
        .map(|e| (e.source_id.as_str(), e))
        .collect();
    let experiences = original
        .experiences
        .iter()
        .map(|orig| {
            if let Some(tr) = exp_map.get(orig.id.as_str()) {
                crate::domain::profile::ExperienceItem {
                    id: orig.id.clone(),
                    role: pick(&tr.role, &orig.role),
                    company: orig.company.clone(),
                    location: pick(&tr.location, &orig.location),
                    start_date: orig.start_date.clone(),
                    end_date: orig.end_date.clone(),
                    current: orig.current,
                    summary: if orig.summary.trim().is_empty() {
                        String::new()
                    } else {
                        pick(&tr.summary, &orig.summary)
                    },
                    highlights: if orig.highlights.is_empty() {
                        Vec::new()
                    } else {
                        pick_highlights(&tr.highlights, &orig.highlights)
                    },
                    technologies: orig.technologies.clone(),
                }
            } else {
                orig.clone()
            }
        })
        .collect();

    let edu_map: HashMap<&str, &crate::ai::provider::RawTranslatedEducation> = translated
        .education
        .iter()
        .map(|e| (e.source_id.as_str(), e))
        .collect();
    let education = original
        .education
        .iter()
        .map(|orig| {
            if let Some(tr) = edu_map.get(orig.id.as_str()) {
                crate::domain::profile::EducationItem {
                    id: orig.id.clone(),
                    degree: pick(&tr.degree, &orig.degree),
                    field_of_study: pick(&tr.field_of_study, &orig.field_of_study),
                    institution: pick(&tr.institution, &orig.institution),
                    location: pick(&tr.location, &orig.location),
                    start_date: orig.start_date.clone(),
                    end_date: orig.end_date.clone(),
                    honors: pick(&tr.honors, &orig.honors),
                    highlights: if orig.highlights.is_empty() {
                        Vec::new()
                    } else {
                        pick_highlights(&tr.highlights, &orig.highlights)
                    },
                }
            } else {
                orig.clone()
            }
        })
        .collect();

    let skill_map: HashMap<&str, &crate::ai::provider::RawTranslatedSkill> = translated
        .skills
        .iter()
        .map(|s| (s.source_id.as_str(), s))
        .collect();
    let skills = original
        .skills
        .iter()
        .map(|orig| {
            if let Some(tr) = skill_map.get(orig.id.as_str()) {
                let proficiency = match &orig.proficiency {
                    Some(orig_prof) if !orig_prof.trim().is_empty() => {
                        let candidate = tr.proficiency.as_deref().unwrap_or("").trim();
                        Some(if candidate.is_empty() {
                            orig_prof.clone()
                        } else {
                            candidate.to_string()
                        })
                    }
                    _ => None,
                };
                crate::domain::profile::SkillItem {
                    id: orig.id.clone(),
                    name: pick(&tr.name, &orig.name),
                    category: pick(&tr.category, &orig.category),
                    proficiency,
                }
            } else {
                orig.clone()
            }
        })
        .collect();

    let lang_map: HashMap<&str, &crate::ai::provider::RawTranslatedLanguage> = translated
        .languages
        .iter()
        .map(|l| (l.source_id.as_str(), l))
        .collect();
    let languages = original
        .languages
        .iter()
        .map(|orig| {
            if let Some(tr) = lang_map.get(orig.id.as_str()) {
                crate::domain::profile::LanguageItem {
                    id: orig.id.clone(),
                    name: pick(&tr.name, &orig.name),
                    proficiency: pick(&tr.proficiency, &orig.proficiency),
                }
            } else {
                orig.clone()
            }
        })
        .collect();

    let custom_map: HashMap<&str, &crate::ai::provider::RawTranslatedCustomSection> = translated
        .custom_sections
        .iter()
        .map(|s| (s.source_id.as_str(), s))
        .collect();
    let custom_sections = original
        .custom_sections
        .iter()
        .map(|orig_sec| {
            let tr_sec = custom_map.get(orig_sec.id.as_str()).copied();
            let item_map: HashMap<&str, &crate::ai::provider::RawTranslatedCustomSectionItem> =
                tr_sec
                    .map(|s| s.items.iter().map(|i| (i.source_id.as_str(), i)).collect())
                    .unwrap_or_default();

            let items = orig_sec
                .items
                .iter()
                .map(|orig_item| {
                    if let Some(tr_item) = item_map.get(orig_item.id.as_str()) {
                        crate::domain::profile::CustomSectionItem {
                            id: orig_item.id.clone(),
                            title: pick(&tr_item.title, &orig_item.title),
                            subtitle: pick(&tr_item.subtitle, &orig_item.subtitle),
                            location: pick(&tr_item.location, &orig_item.location),
                            url: orig_item.url.clone(),
                            start_date: orig_item.start_date.clone(),
                            end_date: orig_item.end_date.clone(),
                            current: orig_item.current,
                            summary: if orig_item.summary.trim().is_empty() {
                                String::new()
                            } else {
                                pick(&tr_item.summary, &orig_item.summary)
                            },
                            highlights: if orig_item.highlights.is_empty() {
                                Vec::new()
                            } else {
                                pick_highlights(&tr_item.highlights, &orig_item.highlights)
                            },
                            technologies: orig_item.technologies.clone(),
                        }
                    } else {
                        orig_item.clone()
                    }
                })
                .collect();

            crate::domain::profile::CustomSection {
                id: orig_sec.id.clone(),
                title: tr_sec
                    .map(|s| pick(&s.title, &orig_sec.title))
                    .unwrap_or_else(|| orig_sec.title.clone()),
                items,
            }
        })
        .collect();

    let mut contact = original.contact.clone();
    let tr_location = if !translated.contact_location.trim().is_empty() {
        translated.contact_location.trim()
    } else {
        translated
            .contact
            .as_ref()
            .map(|c| c.location.trim())
            .unwrap_or("")
    };
    if !original.contact.location.trim().is_empty() && !tr_location.is_empty() {
        contact.location = tr_location.to_string();
    }

    let tr_headline = if !translated.target_role.trim().is_empty() {
        translated.target_role.trim()
    } else if !translated.contact_headline.trim().is_empty() {
        translated.contact_headline.trim()
    } else {
        translated
            .contact
            .as_ref()
            .map(|c| c.headline.trim())
            .unwrap_or("")
    };
    if !original.contact.headline.trim().is_empty() && !tr_headline.is_empty() {
        contact.headline = tr_headline.to_string();
    }

    let fallback_labels = crate::domain::cv::CvLabels::resolve(suggested_labels);
    let resolved_labels = match translated.labels {
        Some(tr_labels) => crate::domain::cv::CvLabels {
            profile: pick(&tr_labels.profile, &fallback_labels.profile),
            experience: pick(&tr_labels.experience, &fallback_labels.experience),
            education: pick(&tr_labels.education, &fallback_labels.education),
            skills: pick(&tr_labels.skills, &fallback_labels.skills),
            languages: pick(&tr_labels.languages, &fallback_labels.languages),
            contact: pick(&tr_labels.contact, &fallback_labels.contact),
            present: pick(&tr_labels.present, &fallback_labels.present),
            core_skills: pick(&tr_labels.core_skills, &fallback_labels.core_skills),
        },
        None => fallback_labels,
    };

    let profile = UserProfile {
        contact,
        summary: if original.summary.trim().is_empty() {
            String::new()
        } else {
            pick(&translated.summary, &original.summary)
        },
        experiences,
        education,
        skills,
        languages,
        custom_sections,
        updated_at: String::new(),
    };

    (profile, resolved_labels)
}

fn clean_string_list(items: Vec<String>) -> Vec<String> {
    let mut seen = HashSet::new();
    items
        .into_iter()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .filter(|s| seen.insert(s.to_ascii_lowercase()))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::ai::provider::{
        RawTailoredCustomSection, RawTailoredCustomSectionItem, RawTailoredEducation,
        RawTailoredExperience,
    };
    use crate::domain::profile::{
        ContactInfo, CustomSection, CustomSectionItem, EducationItem, ExperienceItem, LanguageItem,
        SkillItem,
    };

    fn sample_profile() -> UserProfile {
        UserProfile {
            contact: ContactInfo {
                full_name: "Elena Rostova".into(),
                headline: "Backend Engineer".into(),
                email: "elena@example.com".into(),
                ..Default::default()
            },
            summary: "Backend engineer specializing in distributed Rust services.".into(),
            experiences: vec![ExperienceItem {
                id: "exp-1".into(),
                role: "Software Engineer".into(),
                company: "Northwind".into(),
                location: "Amsterdam".into(),
                start_date: "2022-01".into(),
                end_date: None,
                current: true,
                summary: "Built APIs in Rust and PostgreSQL.".into(),
                highlights: vec!["Reduced p99 latency by 35% in Rust billing service.".into()],
                technologies: vec!["Rust".into(), "PostgreSQL".into()],
            }],
            education: vec![EducationItem {
                id: "edu-1".into(),
                degree: "BSc".into(),
                field_of_study: "Computer Science".into(),
                institution: "TU Delft".into(),
                location: "Delft".into(),
                start_date: "2018".into(),
                end_date: Some("2021".into()),
                honors: "Cum Laude".into(),
                highlights: vec![],
            }],
            skills: vec![SkillItem {
                id: "sk-1".into(),
                name: "Rust".into(),
                category: "Languages".into(),
                proficiency: Some("Advanced".into()),
            }],
            languages: vec![LanguageItem {
                id: "lang-1".into(),
                name: "English".into(),
                proficiency: "Fluent".into(),
            }],
            custom_sections: vec![CustomSection {
                id: "sec-oss".into(),
                title: "Open Source".into(),
                items: vec![CustomSectionItem {
                    id: "oss-paperpuff".into(),
                    title: "Paperpuff".into(),
                    subtitle: "Creator & Maintainer".into(),
                    location: String::new(),
                    url: "github.com/vmiguellima/paperpuff".into(),
                    start_date: "2026-01".into(),
                    end_date: None,
                    current: true,
                    summary: "Local-first CV tailoring desktop app built with Tauri, Rust, and React.".into(),
                    highlights: vec![
                        "Engineered encrypted local SQLite storage and zero-hallucination AI grounding.".into(),
                    ],
                    technologies: vec!["Rust".into(), "Tauri".into(), "React".into()],
                }],
            }],
            updated_at: "2026-12-05T00:00:00Z".into(),
        }
    }

    #[test]
    fn blocks_fabricated_experience_education_skills_and_languages() {
        let profile = sample_profile();
        let job = JobPosting {
            title: "Staff Rust & Kubernetes Architect".into(),
            company: "CloudScale".into(),
            ..Default::default()
        };

        let raw = RawTailoredCvOutput {
            target_role: "Backend Rust Engineer".into(),
            summary: "Backend engineer with Rust API experience.".into(),
            experiences: vec![
                RawTailoredExperience {
                    source_id: "exp-1".into(),
                    highlights: vec!["Cut p99 latency by 35% on Rust billing APIs.".into()],
                    included: true,
                },
                RawTailoredExperience {
                    source_id: "invented-exp-999".into(),
                    highlights: vec!["Led 50-person Kubernetes team at Google.".into()],
                    included: true,
                },
            ],
            education: vec![
                RawTailoredEducation {
                    source_id: "edu-1".into(),
                    highlights: vec![],
                    included: true,
                },
                RawTailoredEducation {
                    source_id: "fake-phd".into(),
                    highlights: vec!["PhD MIT".into()],
                    included: true,
                },
            ],
            custom_sections: vec![
                RawTailoredCustomSection {
                    source_id: "sec-oss".into(),
                    included: true,
                    items: vec![
                        RawTailoredCustomSectionItem {
                            source_id: "oss-paperpuff".into(),
                            highlights: vec![
                                "Architected encrypted Rust/SQLite persistence and strict AI grounding for a local-first desktop app.".into(),
                            ],
                            included: true,
                        },
                        RawTailoredCustomSectionItem {
                            source_id: "fake-oss-item".into(),
                            highlights: vec!["Maintained Kubernetes core scheduler.".into()],
                            included: true,
                        },
                    ],
                },
                RawTailoredCustomSection {
                    source_id: "fake-section".into(),
                    included: true,
                    items: vec![],
                },
            ],
            selected_skill_ids: vec!["sk-1".into(), "Kubernetes".into(), "Go".into()],
            selected_language_ids: vec!["lang-1".into(), "Mandarin".into()],
            matched_strengths: vec!["Strong Rust production experience".into()],
            missing_requirements: vec!["Kubernetes administration".into()],
        };

        let (cv, report) = ground_tailored_cv(&profile, &job, raw);

        // Only real profile records survive
        assert_eq!(cv.experiences.len(), 1);
        assert_eq!(cv.experiences[0].company, "Northwind");
        assert_eq!(cv.experiences[0].role, "Software Engineer");

        assert_eq!(cv.education.len(), 1);
        assert_eq!(cv.education[0].institution, "TU Delft");

        assert_eq!(cv.skills.len(), 1);
        assert_eq!(cv.skills[0].name, "Rust");

        assert_eq!(cv.languages.len(), 1);
        assert_eq!(cv.languages[0].name, "English");

        assert_eq!(cv.custom_sections.len(), 1);
        assert_eq!(cv.custom_sections[0].title, "Open Source");
        assert_eq!(cv.custom_sections[0].items.len(), 1);
        assert_eq!(cv.custom_sections[0].items[0].title, "Paperpuff");
        assert_eq!(
            cv.custom_sections[0].items[0].url,
            "github.com/vmiguellima/paperpuff"
        );
        assert!(cv.custom_sections[0].items[0].highlights[0].contains("encrypted Rust/SQLite"));

        // All fabrications were logged transparently
        assert!(report
            .integrity_notes
            .iter()
            .any(|n| n.contains("invented-exp-999")));
        assert!(report
            .integrity_notes
            .iter()
            .any(|n| n.contains("fake-phd")));
        assert!(report
            .integrity_notes
            .iter()
            .any(|n| n.contains("fake-oss-item")));
        assert!(report
            .integrity_notes
            .iter()
            .any(|n| n.contains("fake-section")));
        assert!(report
            .integrity_notes
            .iter()
            .any(|n| n.contains("Kubernetes")));
        assert!(report
            .integrity_notes
            .iter()
            .any(|n| n.contains("Mandarin")));
    }

    #[test]
    fn grounds_translated_cv_without_fabricating_or_corrupting_facts() {
        let original = CvDocument {
            contact: ContactInfo {
                full_name: "Inês Ferreira".into(),
                headline: "".into(),
                email: "ines@example.com".into(),
                phone: "+351 912 345 678".into(),
                location: "Lisbon, Portugal".into(),
                website: "ines.dev".into(),
                linkedin: "linkedin.com/in/ines".into(),
                github: "github.com/ines".into(),
            },
            target_role: "Senior Software Engineer".into(),
            summary: "Systems engineer building reliable desktop apps.".into(),
            experiences: vec![TailoredExperience {
                source_id: "exp-1".into(),
                role: "Senior Software Engineer".into(),
                company: "Atlantic Labs".into(),
                location: "Lisbon".into(),
                start_date: "2023-01".into(),
                end_date: None,
                current: true,
                highlights: vec!["Built encrypted SQLite storage.".into()],
                included: true,
            }],
            education: vec![TailoredEducation {
                source_id: "edu-1".into(),
                degree: "MSc".into(),
                field_of_study: "Computer Science".into(),
                institution: "IST".into(),
                location: "Lisbon".into(),
                start_date: "2017".into(),
                end_date: Some("2022".into()),
                honors: "With Distinction".into(),
                highlights: vec![],
                included: true,
            }],
            skills: vec![TailoredSkill {
                source_id: "sk-1".into(),
                name: "Rust".into(),
                category: "Languages".into(),
                included: true,
            }],
            languages: vec![TailoredLanguage {
                source_id: "lang-1".into(),
                name: "English".into(),
                proficiency: "Fluent".into(),
                included: false,
            }],
            custom_sections: vec![],
            language: Some("en".into()),
            labels: None,
        };

        // Simulated LLM translation that tries to add a fake experience and translate valid fields.
        let llm_output = crate::ai::provider::RawTranslatedCv {
            contact_location: "Lisboa, Portugal".into(),
            target_role: "Engenheira de Software Sénior".into(),
            summary: "Engenheira de sistemas focada em aplicações desktop fiáveis.".into(),
            experiences: vec![
                crate::ai::provider::RawTranslatedExperience {
                    source_id: "exp-1".into(),
                    role: "Engenheira de Software Sénior".into(),
                    location: "Lisboa".into(),
                    highlights: vec!["Desenvolveu armazenamento SQLite encriptado.".into()],
                    ..Default::default()
                },
                crate::ai::provider::RawTranslatedExperience {
                    source_id: "fake-exp".into(),
                    role: "CTO".into(),
                    location: "Mars".into(),
                    highlights: vec!["Invented work.".into()],
                    ..Default::default()
                },
            ],
            education: vec![crate::ai::provider::RawTranslatedEducation {
                source_id: "edu-1".into(),
                degree: "Mestrado".into(),
                field_of_study: "Engenharia Informática".into(),
                institution: "IST".into(),
                location: "Lisboa".into(),
                honors: "Com Distinção".into(),
                highlights: vec![],
            }],
            skills: vec![crate::ai::provider::RawTranslatedSkill {
                source_id: "sk-1".into(),
                name: "Rust".into(),
                category: "Linguagens".into(),
                ..Default::default()
            }],
            languages: vec![crate::ai::provider::RawTranslatedLanguage {
                source_id: "lang-1".into(),
                name: "Inglês".into(),
                proficiency: "Fluente".into(),
            }],
            custom_sections: vec![],
            labels: Some(crate::domain::cv::CvLabels {
                profile: "Perfil".into(),
                experience: "Experiência".into(),
                education: "Formação".into(),
                skills: "Competências".into(),
                languages: "Idiomas".into(),
                contact: "Contacto".into(),
                present: "Atual".into(),
                core_skills: "Principais".into(),
            }),
            ..Default::default()
        };

        let grounded = ground_translated_cv(&original, llm_output, "pt", None);

        // Immutable identity, company, dates, and included flags stay anchored to original
        assert_eq!(grounded.contact.full_name, "Inês Ferreira");
        assert_eq!(grounded.contact.email, "ines@example.com");
        assert_eq!(grounded.contact.location, "Lisboa, Portugal");
        assert_eq!(grounded.experiences.len(), 1);
        assert_eq!(grounded.experiences[0].company, "Atlantic Labs");
        assert_eq!(grounded.experiences[0].start_date, "2023-01");
        assert!(grounded.experiences[0].current);
        assert!(grounded.experiences[0].included);
        assert_eq!(grounded.experiences[0].role, "Engenheira de Software Sénior");
        assert_eq!(grounded.education[0].degree, "Mestrado");
        assert_eq!(grounded.education[0].start_date, "2017");
        assert_eq!(grounded.skills[0].category, "Linguagens");
        assert!(grounded.skills[0].included);
        assert_eq!(grounded.languages[0].name, "Inglês");
        assert_eq!(grounded.languages[0].proficiency, "Fluente");
        assert!(!grounded.languages[0].included);
        assert_eq!(grounded.language.as_deref(), Some("pt"));
        assert_eq!(grounded.resolved_labels().experience, "Experiência");
    }

    #[test]
    fn ground_translated_profile_preserves_facts_technologies_and_ids() {
        let mut original = sample_profile();
        original.skills[0].proficiency = Some("Expert".into());

        let llm_output = crate::ai::provider::RawTranslatedCv {
            target_role: "Engenheira Backend".into(),
            summary: "Engenheira backend especializada em serviços distribuídos em Rust.".into(),
            experiences: vec![
                crate::ai::provider::RawTranslatedExperience {
                    source_id: "exp-1".into(),
                    role: "Engenheira de Software".into(),
                    location: "Amesterdão".into(),
                    summary: "Desenvolveu APIs em Rust e PostgreSQL.".into(),
                    highlights: vec!["Reduziu a latência p99 em 35%.".into()],
                },
                crate::ai::provider::RawTranslatedExperience {
                    source_id: "hallucinated".into(),
                    role: "VP".into(),
                    ..Default::default()
                },
            ],
            skills: vec![crate::ai::provider::RawTranslatedSkill {
                source_id: "sk-1".into(),
                name: "Rust".into(),
                category: "Linguagens".into(),
                proficiency: Some("Especialista".into()),
            }],
            ..Default::default()
        };

        let pt_preset = crate::domain::cv::CvLabels::for_language_code("pt").unwrap();
        let (translated, labels) =
            ground_translated_profile(&original, llm_output, Some(&pt_preset));

        assert_eq!(translated.contact.full_name, "Elena Rostova");
        assert_eq!(translated.contact.email, "elena@example.com");
        assert_eq!(translated.contact.headline, "Engenheira Backend");
        assert_eq!(translated.experiences.len(), 1);
        assert_eq!(translated.experiences[0].company, "Northwind");
        assert_eq!(translated.experiences[0].start_date, "2022-01");
        assert_eq!(
            translated.experiences[0].technologies,
            vec!["Rust", "PostgreSQL"]
        );
        assert_eq!(
            translated.experiences[0].summary,
            "Desenvolveu APIs em Rust e PostgreSQL."
        );
        assert_eq!(
            translated.skills[0].proficiency.as_deref(),
            Some("Especialista")
        );
        assert_eq!(labels.experience, "Experiência");
    }
}
