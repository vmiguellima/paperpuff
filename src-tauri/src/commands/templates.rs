use tauri::State;

use crate::domain::template::{
    CustomCvTemplate, CustomCvTemplateInput, CvTemplateStyle, GeneratedTemplatePreview,
};
use crate::error::AppResult;
use crate::services::{template_service, AppServices};

#[tauri::command]
pub fn list_custom_templates(services: State<'_, AppServices>) -> AppResult<Vec<CustomCvTemplate>> {
    template_service::list_custom_templates(&services)
}

#[tauri::command]
pub fn save_custom_template(
    services: State<'_, AppServices>,
    template: CustomCvTemplateInput,
) -> AppResult<CustomCvTemplate> {
    template_service::save_custom_template(&services, template)
}

#[tauri::command]
pub fn delete_custom_template(services: State<'_, AppServices>, id: String) -> AppResult<()> {
    template_service::delete_custom_template(&services, &id)
}

#[tauri::command]
pub async fn generate_cv_template(
    services: State<'_, AppServices>,
    prompt: String,
    base_style: Option<CvTemplateStyle>,
    provider_id: Option<String>,
) -> AppResult<GeneratedTemplatePreview> {
    template_service::generate_template_with_ai(&services, prompt, base_style, provider_id).await
}
