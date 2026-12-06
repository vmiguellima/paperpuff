use std::collections::HashMap;
use std::sync::Arc;

use tokio::sync::{watch, Mutex};

use crate::auth::openai_chatgpt::OpenAiChatGptOAuthProvider;
use crate::auth::provider::OAuthProvider;
use crate::error::{AppError, AppResult};

/// Central registry for OAuth-capable AI providers.
///
/// Adding browser OAuth sign-in for a new AI provider (e.g., Claude or Gemini) requires:
/// 1. Implementing `OAuthProvider`
/// 2. Registering it in `OAuthProviderRegistry::with_defaults()`
/// 3. Attaching its descriptor in the corresponding `AiProvider::metadata()`
pub struct OAuthProviderRegistry {
    order: Vec<String>,
    providers: HashMap<String, Arc<dyn OAuthProvider>>,
    /// Per-provider async mutexes to serialize rotating refresh-token calls.
    refresh_locks: HashMap<String, Arc<Mutex<()>>>,
    /// Cancellation senders for in-flight browser sign-in attempts, keyed by provider ID.
    pending_sign_ins: Mutex<HashMap<String, watch::Sender<bool>>>,
}

impl OAuthProviderRegistry {
    pub fn with_defaults() -> Self {
        let mut registry = Self {
            order: Vec::new(),
            providers: HashMap::new(),
            refresh_locks: HashMap::new(),
            pending_sign_ins: Mutex::new(HashMap::new()),
        };

        registry.register(Arc::new(OpenAiChatGptOAuthProvider::new()));
        // Future providers (e.g., Claude OAuth, Gemini OAuth) register here:
        // registry.register(Arc::new(AnthropicOAuthProvider::new()));
        // registry.register(Arc::new(GeminiOAuthProvider::new()));

        registry
    }

    pub fn register(&mut self, provider: Arc<dyn OAuthProvider>) {
        let id = provider.provider_id().to_string();
        if !self.providers.contains_key(&id) {
            self.order.push(id.clone());
        }
        self.providers.insert(id.clone(), provider);
        self.refresh_locks
            .entry(id)
            .or_insert_with(|| Arc::new(Mutex::new(())));
    }

    pub fn get(&self, provider_id: &str) -> AppResult<Arc<dyn OAuthProvider>> {
        self.providers
            .get(provider_id)
            .cloned()
            .ok_or_else(|| {
                AppError::Validation(format!(
                    "Browser sign-in (OAuth) is not available for provider '{provider_id}' yet."
                ))
            })
    }

    pub fn find(&self, provider_id: &str) -> Option<Arc<dyn OAuthProvider>> {
        self.providers.get(provider_id).cloned()
    }

    pub fn list(&self) -> Vec<Arc<dyn OAuthProvider>> {
        self.order
            .iter()
            .filter_map(|id| self.providers.get(id).cloned())
            .collect()
    }

    pub fn refresh_lock(&self, provider_id: &str) -> Option<Arc<Mutex<()>>> {
        self.refresh_locks.get(provider_id).cloned()
    }

    /// Registers a cancellation channel for an in-flight sign-in attempt, canceling any previous
    /// pending attempt for the same provider so ports and listeners are never leaked.
    pub async fn register_pending_sign_in(&self, provider_id: &str) -> watch::Receiver<bool> {
        let (tx, rx) = watch::channel(false);
        let mut guard = self.pending_sign_ins.lock().await;
        if let Some(previous) = guard.insert(provider_id.to_string(), tx) {
            let _ = previous.send(true);
        }
        rx
    }

    pub async fn clear_pending_sign_in(&self, provider_id: &str) {
        let mut guard = self.pending_sign_ins.lock().await;
        guard.remove(provider_id);
    }

    pub async fn cancel_pending_sign_in(&self, provider_id: &str) -> bool {
        let mut guard = self.pending_sign_ins.lock().await;
        if let Some(tx) = guard.remove(provider_id) {
            let _ = tx.send(true);
            true
        } else {
            false
        }
    }
}
