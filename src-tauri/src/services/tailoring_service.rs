use chrono::Utc;
use uuid::Uuid;

use crate::ai::grounding::ground_tailored_cv;
use crate::ai::provider::{JobExtractionInput, TailorCvInput};
use crate::domain::application::{ApplicationRecord, ApplicationStatus};
use crate::domain::job::{JobPosting, ScrapedJobPage};
use crate::error::{AppError, AppResult};
use crate::scraper::fetcher::fetch_job_url;
use crate::services::settings_service::resolve_provider_runtime_config;
use crate::services::AppServices;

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

/// Step 3: Tailor a role-specific CV grounded strictly in the user's saved master profile,
/// and persist it as a new tracked application.
pub async fn create_tailored_application(
    services: &AppServices,
    job: JobPosting,
    layout_id_override: Option<String>,
    provider_id_override: Option<String>,
) -> AppResult<ApplicationRecord> {
    let profile = services.storage.get_profile()?;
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
            },
            &runtime_cfg,
        )
        .await?;

    // Strict anti-hallucination verification & canonical profile anchoring.
    let (tailored_cv, grounding_report) = ground_tailored_cv(&profile, &job, raw_output);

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

/// Re-runs tailoring for an existing tracked application using the latest saved profile.
pub async fn retailor_application(
    services: &AppServices,
    application_id: &str,
    provider_id_override: Option<String>,
) -> AppResult<ApplicationRecord> {
    let mut existing = services
        .storage
        .get_application(application_id)?
        .ok_or_else(|| AppError::NotFound(format!("Application '{application_id}' not found.")))?;

    let profile = services.storage.get_profile()?;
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
            },
            &runtime_cfg,
        )
        .await?;

    let (tailored_cv, grounding_report) = ground_tailored_cv(&profile, &existing.job, raw_output);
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
    use crate::domain::profile::{
        ContactInfo, CustomSection, CustomSectionItem, ExperienceItem, LanguageItem, SkillItem,
        UserProfile,
    };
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
}
