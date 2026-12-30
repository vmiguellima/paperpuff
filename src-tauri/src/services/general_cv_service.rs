use std::collections::HashMap;

use chrono::Utc;
use uuid::Uuid;

use crate::ai::grounding::ground_translated_cv;
use crate::ai::provider::CvTranslationInput;
use crate::domain::cv::{
    normalize_language_code, CvDocument, CvLabels, GeneralCvInput, GeneralCvRecord,
    TranslatedCvResult, DEFAULT_LAYOUT_ID,
};
use crate::error::{AppError, AppResult};
use crate::services::settings_service::resolve_provider_runtime_config;
use crate::services::AppServices;

/// Lists all stored General CV versions (primary first, then most recently updated).
pub fn list_general_cvs(services: &AppServices) -> AppResult<Vec<GeneralCvRecord>> {
    services.storage.list_general_cvs()
}

/// Finds a stored General CV record matching a normalized language code (case-insensitive).
pub fn find_general_cv_by_language(
    services: &AppServices,
    language_code: &str,
) -> AppResult<Option<GeneralCvRecord>> {
    let target = normalize_language_code(language_code, language_code);
    let list = services.storage.list_general_cvs()?;
    Ok(list
        .into_iter()
        .find(|r| normalize_language_code(&r.language_code, &r.language_name) == target))
}

/// Creates or updates a stored General CV version encrypted at rest.
pub fn save_general_cv(
    services: &AppServices,
    input: GeneralCvInput,
) -> AppResult<GeneralCvRecord> {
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
    let now = Utc::now().to_rfc3339();
    let existing_list = services.storage.list_general_cvs()?;

    let existing_record = input
        .id
        .as_deref()
        .map(str::trim)
        .filter(|id| !id.is_empty())
        .and_then(|id| existing_list.iter().find(|r| r.id == id).cloned())
        .or_else(|| {
            existing_list
                .iter()
                .find(|r| normalize_language_code(&r.language_code, &r.language_name) == language_code)
                .cloned()
        });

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
        for mut other in existing_list {
            if other.id != id && other.is_primary {
                other.is_primary = false;
                services.storage.save_general_cv(&other)?;
            }
        }
    }

    let layout_id = if input.layout_id.trim().is_empty() {
        DEFAULT_LAYOUT_ID.to_string()
    } else {
        input.layout_id.trim().to_string()
    };

    let mut document = input.document;
    if document
        .language
        .as_deref()
        .map(str::trim)
        .unwrap_or("")
        .is_empty()
    {
        document.language = Some(language_code.clone());
    }

    let profile_updated_at = input
        .profile_updated_at
        .filter(|s| !s.trim().is_empty())
        .or_else(|| existing_record.as_ref().and_then(|r| r.profile_updated_at.clone()));

    let record = GeneralCvRecord {
        id,
        language_code,
        language_name,
        is_primary: make_primary,
        document,
        layout_id,
        page_size: input.page_size,
        content_customized: input.content_customized,
        profile_updated_at,
        created_at,
        updated_at: now,
    };

    services.storage.save_general_cv(&record)?;
    Ok(record)
}

/// Deletes a stored General CV version. If the deleted version was primary, promotes
/// the next most recently updated stored version (if any).
pub fn delete_general_cv(services: &AppServices, id: &str) -> AppResult<()> {
    let existing = services.storage.get_general_cv(id)?;
    let deleted = services.storage.delete_general_cv(id)?;
    if !deleted {
        return Err(AppError::NotFound(format!(
            "General CV '{id}' was not found."
        )));
    }

    if existing.is_some_and(|r| r.is_primary) {
        let remaining = services.storage.list_general_cvs()?;
        if let Some(mut next_primary) = remaining.into_iter().next() {
            if !next_primary.is_primary {
                next_primary.is_primary = true;
                services.storage.save_general_cv(&next_primary)?;
            }
        }
    }

    Ok(())
}

/// Translates a `CvDocument` (General CV or tailored application CV) into a target language
/// via the chosen AI provider while strictly anchoring all IDs, dates, contact handles, URLs,
/// and `included` flags against the source document.
pub async fn translate_cv_document(
    services: &AppServices,
    document: CvDocument,
    target_language: String,
    target_language_code: Option<String>,
    suggested_labels: Option<CvLabels>,
    provider_id_override: Option<String>,
    on_progress: Option<crate::ai::provider::TranslationProgressCallback>,
) -> AppResult<TranslatedCvResult> {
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
        message: format!("Preparing CV sections for {target_name}…"),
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
        message: format!("Sending CV to {}…", provider.metadata().name),
        detail: Some(provider_label.clone()),
        percent: 14,
        completed_sections: vec![],
    });

    let normalized_code = target_language_code
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(ToString::to_string);

    let input = CvTranslationInput {
        document: document.clone(),
        target_language: target_name.clone(),
        target_language_code: normalized_code.clone(),
        suggested_labels: suggested_labels.clone(),
        experience_summaries: HashMap::new(),
        custom_item_summaries: HashMap::new(),
        skill_proficiencies: HashMap::new(),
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

    let lang_tag = normalized_code.as_deref().unwrap_or(&target_name);
    let grounded = ground_translated_cv(
        &document,
        raw_translated,
        lang_tag,
        suggested_labels.as_ref(),
    );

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

    Ok(TranslatedCvResult {
        document: grounded,
        provider_used: provider_label,
    })
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;

    use tempfile::tempdir;

    use super::*;
    use crate::ai::registry::ProviderRegistry;
    use crate::auth::registry::OAuthProviderRegistry;
    use crate::domain::settings::PageSize;
    use crate::pdf::registry::PdfLayoutRegistry;
    use crate::security::secrets::InMemorySecretStore;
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

    #[test]
    fn stores_multiple_general_cv_languages_and_promotes_primary_on_delete() {
        let services = test_services();

        let en = save_general_cv(
            &services,
            GeneralCvInput {
                id: None,
                language_code: "en".into(),
                language_name: "English".into(),
                is_primary: true,
                document: CvDocument {
                    target_role: "Software Engineer".into(),
                    ..Default::default()
                },
                layout_id: DEFAULT_LAYOUT_ID.into(),
                page_size: PageSize::A4,
                content_customized: false,
                profile_updated_at: None,
            },
        )
        .unwrap();
        assert!(en.is_primary);

        let pt = save_general_cv(
            &services,
            GeneralCvInput {
                id: None,
                language_code: "pt".into(),
                language_name: "Português".into(),
                is_primary: false,
                document: CvDocument {
                    target_role: "Engenheiro de Software".into(),
                    labels: Some(CvLabels {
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
                },
                layout_id: DEFAULT_LAYOUT_ID.into(),
                page_size: PageSize::A4,
                content_customized: true,
                profile_updated_at: Some("2026-12-13T10:00:00Z".into()),
            },
        )
        .unwrap();
        assert!(!pt.is_primary);

        let list = list_general_cvs(&services).unwrap();
        assert_eq!(list.len(), 2);
        assert_eq!(list[0].id, en.id);
        assert_eq!(list[1].id, pt.id);
        assert_eq!(
            list[1].document.resolved_labels().experience,
            "Experiência"
        );

        delete_general_cv(&services, &en.id).unwrap();
        let after = list_general_cvs(&services).unwrap();
        assert_eq!(after.len(), 1);
        assert_eq!(after[0].id, pt.id);
        assert!(after[0].is_primary);
    }
}
