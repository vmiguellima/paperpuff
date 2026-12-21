pub mod application_service;
pub mod general_cv_service;
pub mod oauth_service;
pub mod profile_service;
pub mod settings_service;
pub mod tailoring_service;
pub mod template_service;
pub mod updater_service;

use std::sync::Arc;

use crate::ai::registry::ProviderRegistry;
use crate::auth::registry::OAuthProviderRegistry;
use crate::pdf::registry::PdfLayoutRegistry;
use crate::security::secrets::SecretStore;
use crate::storage::repository::StorageRepository;

/// Dependency-injected service container shared via Tauri managed state.
pub struct AppServices {
    pub storage: Arc<dyn StorageRepository>,
    pub secrets: Arc<dyn SecretStore>,
    pub providers: Arc<ProviderRegistry>,
    pub oauth_providers: Arc<OAuthProviderRegistry>,
    pub pdf_layouts: Arc<PdfLayoutRegistry>,
}

impl AppServices {
    pub fn new(
        storage: Arc<dyn StorageRepository>,
        secrets: Arc<dyn SecretStore>,
        providers: Arc<ProviderRegistry>,
        oauth_providers: Arc<OAuthProviderRegistry>,
        pdf_layouts: Arc<PdfLayoutRegistry>,
    ) -> Self {
        Self {
            storage,
            secrets,
            providers,
            oauth_providers,
            pdf_layouts,
        }
    }
}
