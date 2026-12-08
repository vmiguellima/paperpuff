use chrono::Utc;

use crate::ai::provider::TemplateGenerationInput;
use crate::domain::cv::{CvDocument, CvLayoutMeta, DEFAULT_LAYOUT_ID};
use crate::domain::settings::PageSize;
use crate::domain::template::{
    new_custom_template_id, sanitize_plain_text, sanitize_template_style,
    validate_custom_template_id, CustomCvTemplate, CustomCvTemplateInput, CvTemplateStyle,
    GeneratedTemplatePreview, CUSTOM_TEMPLATE_ID_PREFIX, MAX_CUSTOM_TEMPLATES,
    MAX_STYLE_PROMPT_LEN, MAX_TEMPLATE_DESC_LEN, MAX_TEMPLATE_NAME_LEN,
};
use crate::error::{AppError, AppResult};
use crate::services::settings_service::resolve_provider_runtime_config;
use crate::services::AppServices;

/// Lists all built-in CV layouts followed by user-saved custom templates as unified metadata.
pub fn list_all_layouts(services: &AppServices) -> AppResult<Vec<CvLayoutMeta>> {
    let mut layouts = services.pdf_layouts.list_layouts();
    let custom = services.storage.list_custom_templates()?;
    for tpl in custom {
        layouts.push(CvLayoutMeta {
            id: tpl.id,
            name: tpl.name,
            description: tpl.description,
            page_size: "A4 / Letter".to_string(),
            is_custom: true,
        });
    }
    Ok(layouts)
}

/// Lists all saved custom CV templates with their full declarative style specifications.
pub fn list_custom_templates(services: &AppServices) -> AppResult<Vec<CustomCvTemplate>> {
    services.storage.list_custom_templates()
}

/// Validates, sanitizes, and persists a new or updated custom CV template.
pub fn save_custom_template(
    services: &AppServices,
    input: CustomCvTemplateInput,
) -> AppResult<CustomCvTemplate> {
    let name = sanitize_plain_text(&input.name, MAX_TEMPLATE_NAME_LEN);
    if name.len() < 2 {
        return Err(AppError::Validation(
            "Template name must be at least 2 characters.".into(),
        ));
    }

    let description = sanitize_plain_text(&input.description, MAX_TEMPLATE_DESC_LEN);
    let ai_prompt_summary = input
        .ai_prompt_summary
        .as_deref()
        .map(|s| sanitize_plain_text(s, MAX_TEMPLATE_DESC_LEN))
        .filter(|s| !s.is_empty());

    let (sanitized_style, _adjustments) = sanitize_template_style(&input.style);

    let now = Utc::now().to_rfc3339();
    let (id, created_at) = match input.id.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        Some(existing_id) => {
            validate_custom_template_id(existing_id)?;
            if let Some(prev) = services.storage.get_custom_template(existing_id)? {
                (prev.id, prev.created_at)
            } else {
                ensure_template_quota(services)?;
                (existing_id.to_string(), now.clone())
            }
        }
        None => {
            ensure_template_quota(services)?;
            (new_custom_template_id(), now.clone())
        }
    };

    let template = CustomCvTemplate {
        id,
        name,
        description,
        style: sanitized_style,
        created_with_ai: input.created_with_ai,
        ai_prompt_summary,
        created_at,
        updated_at: now,
    };

    services.storage.save_custom_template(&template)?;
    Ok(template)
}

fn ensure_template_quota(services: &AppServices) -> AppResult<()> {
    let current = services.storage.list_custom_templates()?;
    if current.len() >= MAX_CUSTOM_TEMPLATES {
        return Err(AppError::Validation(format!(
            "You can save up to {MAX_CUSTOM_TEMPLATES} custom templates. Delete an unused template before creating another."
        )));
    }
    Ok(())
}

/// Deletes a user-saved custom CV template (built-in templates cannot be deleted).
/// Safely resets the user's default layout back to `classic-editorial` if it referenced this template.
pub fn delete_custom_template(services: &AppServices, id: &str) -> AppResult<()> {
    validate_custom_template_id(id)?;
    let deleted = services.storage.delete_custom_template(id)?;
    if !deleted {
        return Err(AppError::NotFound(format!(
            "Custom template '{id}' not found."
        )));
    }

    let mut settings = services.storage.get_settings()?;
    if settings.default_layout_id == id {
        settings.default_layout_id = DEFAULT_LAYOUT_ID.to_string();
        services.storage.save_settings(&settings)?;
    }

    Ok(())
}

/// Generates a declarative, WCAG-validated CV template draft from a natural-language style prompt
/// using the selected AI provider (or the built-in offline style synthesizer).
/// Never sends candidate PII or CV data to the provider.
pub async fn generate_template_with_ai(
    services: &AppServices,
    prompt: String,
    base_style: Option<CvTemplateStyle>,
    provider_id_override: Option<String>,
) -> AppResult<GeneratedTemplatePreview> {
    let cleaned_prompt = sanitize_plain_text(&prompt, MAX_STYLE_PROMPT_LEN);
    if cleaned_prompt.len() < 5 {
        return Err(AppError::Validation(
            "Describe the visual style you want (at least 5 characters).".into(),
        ));
    }

    let settings = services.storage.get_settings()?;
    let provider_id = provider_id_override
        .filter(|id| !id.trim().is_empty())
        .unwrap_or_else(|| settings.active_provider_id.clone());

    let provider = services.providers.get(&provider_id)?;
    let runtime_cfg = resolve_provider_runtime_config(services, &provider_id, &settings).await?;

    let sanitized_base = base_style.as_ref().map(|s| sanitize_template_style(s).0);
    let raw = provider
        .generate_template(
            &TemplateGenerationInput {
                prompt: cleaned_prompt.clone(),
                base_style: sanitized_base,
            },
            &runtime_cfg,
        )
        .await?;

    let (sanitized_style, adjustments) = sanitize_template_style(&raw.style);
    let name = {
        let candidate = sanitize_plain_text(&raw.name, MAX_TEMPLATE_NAME_LEN);
        if candidate.len() >= 2 {
            candidate
        } else {
            "AI Custom Template".to_string()
        }
    };
    let description = {
        let candidate = sanitize_plain_text(&raw.description, MAX_TEMPLATE_DESC_LEN);
        if !candidate.is_empty() {
            candidate
        } else {
            "Custom declarative CV template generated with AI.".to_string()
        }
    };

    let now = Utc::now().to_rfc3339();
    let template = CustomCvTemplate {
        id: new_custom_template_id(),
        name,
        description,
        style: sanitized_style,
        created_with_ai: true,
        ai_prompt_summary: Some(sanitize_plain_text(&cleaned_prompt, MAX_TEMPLATE_DESC_LEN)),
        created_at: now.clone(),
        updated_at: now,
    };

    Ok(GeneratedTemplatePreview {
        template,
        provider_used: format!("{} ({})", provider.metadata().name, runtime_cfg.model),
        adjustments,
    })
}

/// Resolves any built-in layout ID or saved custom template ID and renders PDF bytes.
pub fn render_cv_pdf(
    services: &AppServices,
    layout_id: &str,
    cv: &CvDocument,
    page_size: PageSize,
) -> AppResult<Vec<u8>> {
    if layout_id.starts_with(CUSTOM_TEMPLATE_ID_PREFIX) {
        if let Some(custom) = services.storage.get_custom_template(layout_id)? {
            return services
                .pdf_layouts
                .render_custom_style(&custom.style, cv, page_size);
        }
        return services
            .pdf_layouts
            .render_pdf(DEFAULT_LAYOUT_ID, cv, page_size);
    }

    services.pdf_layouts.render_pdf(layout_id, cv, page_size)
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;
    use tempfile::tempdir;

    use super::*;
    use crate::ai::registry::ProviderRegistry;
    use crate::auth::registry::OAuthProviderRegistry;
    use crate::domain::template::{
        modern_executive_style, FontFamilyChoice, TemplateStructure, MODERN_EXECUTIVE_LAYOUT_ID,
    };
    use crate::pdf::registry::PdfLayoutRegistry;
    use crate::security::secrets::InMemorySecretStore;
    use crate::storage::sqlite::SqliteRepository;

    fn make_services() -> (tempfile::TempDir, AppServices) {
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
        (dir, services)
    }

    #[tokio::test]
    async fn generates_saves_renders_and_deletes_custom_template_safely() {
        let (_dir, services) = make_services();

        // Built-in layouts include Classic Editorial and Modern Executive.
        let initial_layouts = list_all_layouts(&services).unwrap();
        assert!(initial_layouts.iter().any(|l| l.id == DEFAULT_LAYOUT_ID));
        assert!(initial_layouts
            .iter()
            .any(|l| l.id == MODERN_EXECUTIVE_LAYOUT_ID));

        // Generate an offline AI template from a style prompt.
        let generated = generate_template_with_ai(
            &services,
            "Two-column forest green editorial serif layout with pills, justified paragraphs, and compact density".into(),
            None,
            Some("local-extractive".into()),
        )
        .await
        .unwrap();

        assert_eq!(
            generated.template.style.structure,
            TemplateStructure::TwoColumnSidebar
        );
        assert_eq!(
            generated.template.style.typography.font_family,
            FontFamilyChoice::Editorial
        );
        assert_eq!(
            generated.template.style.typography.paragraph_alignment,
            crate::domain::template::ParagraphAlignment::Justify
        );
        assert_eq!(generated.template.style.palette.accent, "#1B4332");

        // Save custom template and verify persistence + PDF export.
        let saved = save_custom_template(
            &services,
            CustomCvTemplateInput {
                id: None,
                name: generated.template.name,
                description: generated.template.description,
                style: generated.template.style,
                created_with_ai: true,
                ai_prompt_summary: generated.template.ai_prompt_summary,
            },
        )
        .unwrap();
        assert!(saved.id.starts_with(CUSTOM_TEMPLATE_ID_PREFIX));

        let pdf_bytes =
            render_cv_pdf(&services, &saved.id, &CvDocument::default(), PageSize::A4).unwrap();
        assert!(pdf_bytes.starts_with(b"%PDF-1."));

        // Built-in templates cannot be deleted.
        assert!(delete_custom_template(&services, MODERN_EXECUTIVE_LAYOUT_ID).is_err());

        // Set default layout to custom template, then delete it and verify safe fallback to default.
        let mut settings = services.storage.get_settings().unwrap();
        settings.default_layout_id = saved.id.clone();
        services.storage.save_settings(&settings).unwrap();

        delete_custom_template(&services, &saved.id).unwrap();
        let reloaded_settings = services.storage.get_settings().unwrap();
        assert_eq!(reloaded_settings.default_layout_id, DEFAULT_LAYOUT_ID);

        // Save rejects invalid / injection-laced style gracefully by sanitizing.
        let mut hostile = modern_executive_style();
        hostile.palette.accent = "javascript:alert(1)".into();
        let clean = save_custom_template(
            &services,
            CustomCvTemplateInput {
                id: None,
                name: "Clean\u{202E}Test".into(),
                description: "Desc".into(),
                style: hostile,
                created_with_ai: false,
                ai_prompt_summary: None,
            },
        )
        .unwrap();
        assert!(clean.style.palette.accent.starts_with('#'));
        assert!(!clean.name.contains('\u{202E}'));
    }
}
