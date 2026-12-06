use std::collections::HashMap;
use std::sync::Arc;

use crate::ai::anthropic::AnthropicProvider;
use crate::ai::gemini::GeminiProvider;
use crate::ai::local_extractive::LocalExtractiveProvider;
use crate::ai::openai::OpenAiProvider;
use crate::ai::openai_compatible::OpenAiCompatibleProvider;
use crate::ai::provider::AiProvider;
use crate::domain::settings::ProviderMetadata;
use crate::error::{AppError, AppResult};

/// Central registry for AI providers.
/// Adding a new AI provider requires implementing `AiProvider` and registering it here.
pub struct ProviderRegistry {
    order: Vec<String>,
    providers: HashMap<String, Arc<dyn AiProvider>>,
}

impl ProviderRegistry {
    pub fn with_defaults() -> Self {
        let mut registry = Self {
            order: Vec::new(),
            providers: HashMap::new(),
        };

        registry.register(Arc::new(OpenAiProvider::new()));
        registry.register(Arc::new(AnthropicProvider::new()));
        registry.register(Arc::new(GeminiProvider::new()));
        registry.register(Arc::new(OpenAiCompatibleProvider::new()));
        registry.register(Arc::new(LocalExtractiveProvider::new()));

        registry
    }

    pub fn register(&mut self, provider: Arc<dyn AiProvider>) {
        let id = provider.id().to_string();
        if !self.providers.contains_key(&id) {
            self.order.push(id.clone());
        }
        self.providers.insert(id, provider);
    }

    pub fn get(&self, id: &str) -> AppResult<Arc<dyn AiProvider>> {
        self.providers
            .get(id)
            .cloned()
            .ok_or_else(|| AppError::Validation(format!("Unknown AI provider '{id}'.")))
    }

    pub fn list_metadata(&self) -> Vec<ProviderMetadata> {
        self.order
            .iter()
            .filter_map(|id| self.providers.get(id))
            .map(|p| p.metadata())
            .collect()
    }
}
