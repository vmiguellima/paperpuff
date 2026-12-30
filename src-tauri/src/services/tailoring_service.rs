use chrono::Utc;
use uuid::Uuid;

use crate::ai::grounding::ground_tailored_cv;
use crate::ai::provider::{JobExtractionInput, TailorCvInput};
use crate::domain::application::{ApplicationRecord, ApplicationStatus};
use crate::domain::cv::{default_language_name_for_code, normalize_language_code, CvLabels};
use crate::domain::job::{JobPosting, ScrapedJobPage};
use crate::error::{AppError, AppResult};
use crate::scraper::fetcher::fetch_job_url;
use crate::services::settings_service::resolve_provider_runtime_config;
use crate::services::{general_cv_service, profile_service, AppServices};

/// Step 1: Fetch raw text cleanly from a public job vacancy URL.
pub async fn scrape_job_url(url: &str) -> AppResult<ScrapedJobPage> {
    fetch_job_url(url).await
}

/// Step 2: Parse structured job details from scraped or pasted job text via the selected AI provider.
pub async fn extract_job_details(
    services: &AppServices,
    url: String,
    page_title: String,
    raw_text: String,
    provider_id_override: Option<String>,
) -> AppResult<JobPosting> {
    if raw_text.trim().len() < 20 {
        return Err(AppError::Validation(
            "Please provide the job vacancy URL or paste the job description text first.".into(),
        ));
    }

    let settings = services.storage.get_settings()?;
    let provider_id = provider_id_override
        .filter(|id| !id.trim().is_empty())
        .unwrap_or_else(|| settings.active_provider_id.clone());

    let provider = services.providers.get(&provider_id)?;
    let runtime_cfg = resolve_provider_runtime_config(services, &provider_id, &settings).await?;

    let input = JobExtractionInput {
        url: url.trim().to_string(),
        page_title: page_title.trim().to_string(),
        raw_text: raw_text.trim().to_string(),
        fetched_at: Utc::now().to_rfc3339(),
    };

    provider.extract_job(&input, &runtime_cfg).await
}

/// Resolves CV section headers for a language code in priority order:
/// 1. Saved General CV custom labels for that language
/// 2. Optional caller-provided fallback labels
/// 3. Built-in preset labels for that language code
fn resolve_headers_for_language(
    services: &AppServices,
    language_code: &str,
    fallback_labels: Option<CvLabels>,
) -> AppResult<Option<CvLabels>> {
    if let Some(gen_cv) = general_cv_service::find_general_cv_by_language(services, language_code)? {
        if let Some(labels) = gen_cv.document.labels {
            return Ok(Some(CvLabels::resolve(Some(&labels))));
        }
    }
    if let Some(labels) = fallback_labels {
        return Ok(Some(CvLabels::resolve(Some(&labels))));
    }
    Ok(CvLabels::for_language_code(language_code))
}

/// Step 3: Tailor a role-specific CV grounded strictly in the user's saved language profile,
/// applying saved General CV header translations for that language, and persist it as a tracked application.
pub async fn create_tailored_application(
    services: &AppServices,
    job: JobPosting,
    layout_id_override: Option<String>,
    provider_id_override: Option<String>,
    language_code: Option<String>,
    fallback_labels: Option<CvLabels>,
) -> AppResult<ApplicationRecord> {
    let requested_code = language_code
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| normalize_language_code(s, s));

    let resolved_record =
        profile_service::resolve_profile_for_language(services, requested_code.as_deref())?;

    let (profile, effective_lang_code, effective_lang_name) = match resolved_record {
        Some(rec) => {
            let code = rec.language_code.clone();
            let name = rec.language_name.clone();
            (rec.profile, Some(code), Some(name))
        }
        None => {
            let legacy = services.storage.get_profile()?;
            let name = requested_code.as_deref().map(|c| {
                default_language_name_for_code(c)
                    .unwrap_or(c)
                    .to_string()
            });
            (legacy, requested_code.clone(), name)
        }
    };

    if !profile.has_tailorable_content() {
        return Err(AppError::Validation(
            "Your profile is empty. Add your experience, custom sections, education, skills, or languages in Profile before tailoring a CV."
                .into(),
        ));
    }

    let settings = services.storage.get_settings()?;
    let provider_id = provider_id_override
        .filter(|id| !id.trim().is_empty())
        .unwrap_or_else(|| settings.active_provider_id.clone());

    let provider = services.providers.get(&provider_id)?;
    let runtime_cfg = resolve_provider_runtime_config(services, &provider_id, &settings).await?;

    let raw_output = provider
        .tailor_cv(
            &TailorCvInput {
                profile: profile.clone(),
                job: job.clone(),
                target_language: effective_lang_name.clone(),
            },
            &runtime_cfg,
        )
        .await?;

    // Strict anti-hallucination verification & canonical profile anchoring.
    let (mut tailored_cv, grounding_report) = ground_tailored_cv(&profile, &job, raw_output);

    if let Some(code) = effective_lang_code.as_deref() {
        tailored_cv.language = Some(code.to_string());
        tailored_cv.labels = resolve_headers_for_language(services, code, fallback_labels)?;
    } else if let Some(labels) = fallback_labels {
        tailored_cv.labels = Some(CvLabels::resolve(Some(&labels)));
    }

    let now = Utc::now();
    let layout_id = layout_id_override
        .filter(|l| !l.trim().is_empty())
        .unwrap_or(settings.default_layout_id);

    let record = ApplicationRecord {
        id: Uuid::new_v4().to_string(),
        job,
        tailored_cv,
        layout_id,
        grounding_report,
        status: ApplicationStatus::Draft,
        applied_date: now.format("%Y-%m-%d").to_string(),
        notes: String::new(),
        provider_used: format!("{} ({})", provider.metadata().name, runtime_cfg.model),
        created_at: now.to_rfc3339(),
        updated_at: now.to_rfc3339(),
    };

    services.storage.save_application(&record)?;
    Ok(record)
}

/// Re-runs tailoring for an existing tracked application using the latest saved profile
/// for that application's language (falling back to primary profile) while preserving headers.
pub async fn retailor_application(
    services: &AppServices,
    application_id: &str,
    provider_id_override: Option<String>,
) -> AppResult<ApplicationRecord> {
    let mut existing = services
        .storage
        .get_application(application_id)?
        .ok_or_else(|| AppError::NotFound(format!("Application '{application_id}' not found.")))?;

    let existing_lang = existing
        .tailored_cv
        .language
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| normalize_language_code(s, s));
    let existing_labels = existing.tailored_cv.labels.clone();

    let resolved_record =
        profile_service::resolve_profile_for_language(services, existing_lang.as_deref())?;

    let (profile, effective_lang_code, effective_lang_name) = match resolved_record {
        Some(rec) => {
            let code = existing_lang.clone().unwrap_or_else(|| rec.language_code.clone());
            let name = if existing_lang.as_deref() == Some(rec.language_code.as_str())
                || existing_lang.is_none()
            {
                rec.language_name.clone()
            } else {
                default_language_name_for_code(&code)
                    .unwrap_or(&rec.language_name)
                    .to_string()
            };
            (rec.profile, Some(code), Some(name))
        }
        None => (services.storage.get_profile()?, existing_lang.clone(), None),
    };

    if !profile.has_tailorable_content() {
        return Err(AppError::Validation(
            "Add experience, custom sections, education, skills, or languages to your Profile before re-tailoring."
                .into(),
        ));
    }

    let settings = services.storage.get_settings()?;
    let provider_id = provider_id_override
        .filter(|id| !id.trim().is_empty())
        .unwrap_or_else(|| settings.active_provider_id.clone());

    let provider = services.providers.get(&provider_id)?;
    let runtime_cfg = resolve_provider_runtime_config(services, &provider_id, &settings).await?;

    let raw_output = provider
        .tailor_cv(
            &TailorCvInput {
                profile: profile.clone(),
                job: existing.job.clone(),
                target_language: effective_lang_name,
            },
            &runtime_cfg,
        )
        .await?;

    let (mut tailored_cv, grounding_report) =
        ground_tailored_cv(&profile, &existing.job, raw_output);
    tailored_cv.language = effective_lang_code.clone();
    tailored_cv.labels = match existing_labels {
        Some(labels) => Some(labels),
        None => match effective_lang_code.as_deref() {
            Some(code) => resolve_headers_for_language(services, code, None)?,
            None => None,
        },
    };

    existing.tailored_cv = tailored_cv;
    existing.grounding_report = grounding_report;
    existing.provider_used = format!("{} ({})", provider.metadata().name, runtime_cfg.model);
    existing.updated_at = Utc::now().to_rfc3339();

    services.storage.save_application(&existing)?;
    Ok(existing)
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;

    use tempfile::tempdir;

    use super::*;
    use crate::ai::registry::ProviderRegistry;
    use crate::auth::registry::OAuthProviderRegistry;
    use crate::domain::cv::{CvDocument, GeneralCvInput, DEFAULT_LAYOUT_ID};
    use crate::domain::profile::{
        ContactInfo, CustomSection, CustomSectionItem, ExperienceItem, LanguageItem,
        ProfileRecordInput, SkillItem, UserProfile,
    };
    use crate::domain::settings::PageSize;
    use crate::pdf::registry::PdfLayoutRegistry;
    use crate::security::secrets::InMemorySecretStore;
    use crate::storage::sqlite::SqliteRepository;

    #[tokio::test]
    async fn end_to_end_offline_tailoring_and_pdf_export() {
        let dir = tempdir().unwrap();
        let secrets: Arc<dyn crate::security::secrets::SecretStore> =
            Arc::new(InMemorySecretStore::new());
        let storage: Arc<dyn crate::storage::repository::StorageRepository> =
            Arc::new(SqliteRepository::open(dir.path().join("paperpuff.db"), &secrets).unwrap());
        let services = AppServices::new(
            storage,
            secrets,
            Arc::new(ProviderRegistry::with_defaults()),
            Arc::new(OAuthProviderRegistry::with_defaults()),
            Arc::new(PdfLayoutRegistry::with_defaults()),
        );

        let profile = UserProfile {
            contact: ContactInfo {
                full_name: "Samira Patel".into(),
                headline: "Full-Stack TypeScript & Rust Engineer".into(),
                email: "samira@example.com".into(),
                location: "London, UK".into(),
                ..Default::default()
            },
            summary: "Engineer focused on reliable desktop apps with Rust and React.".into(),
            experiences: vec![ExperienceItem {
                id: "exp-1".into(),
                role: "Software Engineer".into(),
                company: "BrightLabs".into(),
                location: "London".into(),
                start_date: "2023-01".into(),
                end_date: None,
                current: true,
                summary: "Built Tauri and React applications.".into(),
                highlights: vec![
                    "Shipped local-first Tauri app with encrypted SQLite storage.".into(),
                    "Built accessible React component library.".into(),
                ],
                technologies: vec!["Rust".into(), "TypeScript".into(), "React".into()],
            }],
            education: vec![],
            skills: vec![
                SkillItem {
                    id: "sk-1".into(),
                    name: "Rust".into(),
                    category: "Languages".into(),
                    proficiency: None,
                },
                SkillItem {
                    id: "sk-2".into(),
                    name: "TypeScript".into(),
                    category: "Languages".into(),
                    proficiency: None,
                },
            ],
            languages: vec![LanguageItem {
                id: "lang-1".into(),
                name: "English".into(),
                proficiency: "Native".into(),
            }],
            custom_sections: vec![CustomSection {
                id: "sec-oss".into(),
                title: "Open Source".into(),
                items: vec![CustomSectionItem {
                    id: "oss-1".into(),
                    title: "Paperpuff".into(),
                    subtitle: "Creator & Maintainer".into(),
                    location: String::new(),
                    url: "github.com/vmiguellima/paperpuff".into(),
                    start_date: "2026-01".into(),
                    end_date: None,
                    current: true,
                    summary: "Open-source local-first CV tailoring desktop app.".into(),
                    highlights: vec![
                        "Designed declarative PDF and React CV layouts in Rust and TypeScript.".into(),
                    ],
                    technologies: vec!["Rust".into(), "TypeScript".into(), "Tauri".into()],
                }],
            }],
            updated_at: String::new(),
        };

        crate::services::profile_service::save_profile(&services, profile).unwrap();

        let job = extract_job_details(
            &services,
            "https://example.com/jobs/desktop-eng".into(),
            "Desktop Engineer - Acme".into(),
            "Job Title: Desktop Engineer\nCompany: Acme\nLocation: Remote\n- Experience with Rust and TypeScript\n- Knowledge of Kubernetes and Terraform\n- Build clean desktop interfaces".into(),
            Some("local-extractive".into()),
        )
        .await
        .unwrap();

        assert_eq!(job.title, "Desktop Engineer");
        assert_eq!(job.company, "Acme");

        let app = create_tailored_application(
            &services,
            job,
            None,
            Some("local-extractive".into()),
            None,
            None,
        )
        .await
        .unwrap();

        assert_eq!(app.tailored_cv.experiences.len(), 1);
        assert_eq!(app.tailored_cv.skills.len(), 2);
        assert_eq!(app.tailored_cv.custom_sections.len(), 1);
        assert_eq!(app.tailored_cv.custom_sections[0].title, "Open Source");
        assert_eq!(app.tailored_cv.custom_sections[0].items[0].title, "Paperpuff");
        // Kubernetes/Terraform is NOT invented in skills; it is reported honestly in missing_requirements.
        assert!(app
            .tailored_cv
            .skills
            .iter()
            .all(|s| s.name != "Kubernetes" && s.name != "Terraform"));
        assert!(app
            .grounding_report
            .missing_requirements
            .iter()
            .any(|r| r.contains("Kubernetes")));

        let pdf_out = dir.path().join("samira_cv.pdf");
        crate::services::application_service::export_cv_to_pdf_file(
            &services,
            &app.tailored_cv,
            &app.layout_id,
            crate::domain::settings::PageSize::A4,
            pdf_out.to_str().unwrap(),
        )
        .unwrap();

        let pdf_bytes = std::fs::read(&pdf_out).unwrap();
        assert!(pdf_bytes.starts_with(b"%PDF-1."));
    }

    #[tokio::test]
    async fn tailors_using_selected_language_profile_and_saved_general_cv_headers() {
        let dir = tempdir().unwrap();
        let secrets: Arc<dyn crate::security::secrets::SecretStore> =
            Arc::new(InMemorySecretStore::new());
        let storage: Arc<dyn crate::storage::repository::StorageRepository> =
            Arc::new(SqliteRepository::open(dir.path().join("paperpuff.db"), &secrets).unwrap());
        let services = AppServices::new(
            storage,
            secrets,
            Arc::new(ProviderRegistry::with_defaults()),
            Arc::new(OAuthProviderRegistry::with_defaults()),
            Arc::new(PdfLayoutRegistry::with_defaults()),
        );

        let en_profile = UserProfile {
            contact: ContactInfo {
                full_name: "Inês Ferreira".into(),
                headline: "Senior Software Engineer".into(),
                ..Default::default()
            },
            summary: "English summary.".into(),
            experiences: vec![ExperienceItem {
                id: "exp-1".into(),
                role: "Senior Software Engineer".into(),
                company: "Atlantic Labs".into(),
                location: "Lisbon".into(),
                start_date: "2023-01".into(),
                end_date: None,
                current: true,
                summary: String::new(),
                highlights: vec!["Built Rust desktop apps.".into()],
                technologies: vec!["Rust".into()],
            }],
            ..Default::default()
        };

        let mut pt_profile = en_profile.clone();
        pt_profile.contact.headline = "Engenheira de Software Sénior".into();
        pt_profile.summary = "Resumo em português.".into();
        pt_profile.experiences[0].role = "Engenheira de Software Sénior".into();
        pt_profile.experiences[0].location = "Lisboa".into();
        pt_profile.experiences[0].highlights = vec!["Desenvolveu apps desktop em Rust.".into()];

        profile_service::save_profile_version(
            &services,
            ProfileRecordInput {
                id: None,
                language_code: "en".into(),
                language_name: "English".into(),
                is_primary: true,
                profile: en_profile,
            },
        )
        .unwrap();

        let saved_pt_profile = profile_service::save_profile_version(
            &services,
            ProfileRecordInput {
                id: None,
                language_code: "pt".into(),
                language_name: "Português".into(),
                is_primary: false,
                profile: pt_profile.clone(),
            },
        )
        .unwrap();

        // Save customized Portuguese section headers in General CV.
        let mut custom_pt_labels = CvLabels::for_language_code("pt").unwrap();
        custom_pt_labels.experience = "Percurso Profissional".into();
        general_cv_service::save_general_cv(
            &services,
            GeneralCvInput {
                id: None,
                language_code: "pt".into(),
                language_name: "Português".into(),
                is_primary: false,
                document: CvDocument {
                    language: Some("pt".into()),
                    labels: Some(custom_pt_labels.clone()),
                    ..Default::default()
                },
                layout_id: DEFAULT_LAYOUT_ID.into(),
                page_size: PageSize::A4,
                content_customized: false,
                profile_updated_at: Some(saved_pt_profile.updated_at.clone()),
            },
        )
        .unwrap();

        let job = JobPosting {
            url: "https://example.pt/vaga".into(),
            title: "Engenheira Rust".into(),
            company: "TechPT".into(),
            location: "Lisboa".into(),
            employment_type: "Tempo inteiro".into(),
            description: "Desenvolvimento em Rust.".into(),
            requirements: vec!["Rust".into()],
            responsibilities: vec!["Construir software fiável".into()],
            required_skills: vec![],
            fetched_at: "2026-12-30T00:00:00Z".into(),
        };

        let app = create_tailored_application(
            &services,
            job,
            None,
            Some("local-extractive".into()),
            Some("pt".into()),
            None,
        )
        .await
        .unwrap();

        assert_eq!(app.tailored_cv.language.as_deref(), Some("pt"));
        assert_eq!(app.tailored_cv.target_role, "Engenheira de Software Sénior");
        assert_eq!(app.tailored_cv.experiences[0].role, "Engenheira de Software Sénior");
        assert_eq!(
            app.tailored_cv.resolved_labels().experience,
            "Percurso Profissional"
        );
        assert_eq!(app.tailored_cv.resolved_labels().present, "Atual");

        // Update Portuguese profile and verify re-tailor reloads PT profile & preserves headers.
        let mut updated_pt = pt_profile;
        updated_pt.summary = "Resumo atualizado em português.".into();
        profile_service::save_profile_version(
            &services,
            ProfileRecordInput {
                id: Some(saved_pt_profile.id),
                language_code: "pt".into(),
                language_name: "Português".into(),
                is_primary: false,
                profile: updated_pt,
            },
        )
        .unwrap();

        let retailored = retailor_application(&services, &app.id, Some("local-extractive".into()))
            .await
            .unwrap();
        assert_eq!(retailored.tailored_cv.language.as_deref(), Some("pt"));
        assert_eq!(retailored.tailored_cv.summary, "Resumo atualizado em português.");
        assert_eq!(
            retailored.tailored_cv.resolved_labels().experience,
            "Percurso Profissional"
        );
    }
}
