use std::collections::HashMap;
use std::sync::Mutex;

use crate::error::{AppError, AppResult};

const SERVICE_NAME: &str = "me.paperpuff.app";

/// Abstraction over the operating system's secure credential store.
/// API keys are stored exclusively behind this interface and never written to app databases or logs.
pub trait SecretStore: Send + Sync {
    fn backend_name(&self) -> &'static str;
    fn set_secret(&self, key: &str, value: &str) -> AppResult<()>;
    fn get_secret(&self, key: &str) -> AppResult<Option<String>>;
    fn delete_secret(&self, key: &str) -> AppResult<()>;
    fn is_available(&self) -> bool;
}

/// Build the credential key slot for an AI provider API key.
pub fn provider_api_key_slot(provider_id: &str) -> String {
    format!("provider:{}:api_key", provider_id.trim())
}

/// Build the credential key slot for a provider's encrypted/protected OAuth token session.
/// Stored exclusively in the OS credential store and never written to SQLite or exposed to the UI.
pub fn provider_oauth_session_slot(provider_id: &str) -> String {
    format!("provider:{}:oauth_session", provider_id.trim())
}

/// Build the key slot for a provider's non-token dynamic OAuth client registration metadata
/// (e.g., issued `client_id` retained across sign-outs so returning sign-in reuses the registration).
pub fn provider_oauth_registration_slot(provider_id: &str) -> String {
    format!("provider:{}:oauth_registration", provider_id.trim())
}

/// Stable opaque host identifier (`urn:uuid:...`) reused across sign-ins on this installation.
pub const OAUTH_HOST_ID_SLOT: &str = "paperpuff:oauth_host_id";

/// Credential key slot for the local at-rest data encryption key.
pub const DATA_ENCRYPTION_KEY_SLOT: &str = "paperpuff:data_encryption_key";

/// OS-native secure credential store backed by:
/// - macOS Keychain (`apple-native`)
/// - Windows Credential Manager (`windows-native`)
/// - Linux Secret Service (`sync-secret-service`)
pub struct OsKeyringSecretStore;

impl OsKeyringSecretStore {
    pub fn new() -> Self {
        Self
    }

    fn entry(key: &str) -> AppResult<keyring::Entry> {
        keyring::Entry::new(SERVICE_NAME, key).map_err(|e| {
            AppError::Security(format!(
                "Could not initialize OS credential store entry: {e}"
            ))
        })
    }
}

impl Default for OsKeyringSecretStore {
    fn default() -> Self {
        Self::new()
    }
}

impl SecretStore for OsKeyringSecretStore {
    fn backend_name(&self) -> &'static str {
        #[cfg(target_os = "macos")]
        {
            "macOS Keychain"
        }
        #[cfg(target_os = "windows")]
        {
            "Windows Credential Manager"
        }
        #[cfg(target_os = "linux")]
        {
            "Linux Secret Service (Keyring)"
        }
        #[cfg(not(any(target_os = "macos", target_os = "windows", target_os = "linux")))]
        {
            "OS Credential Store"
        }
    }

    fn set_secret(&self, key: &str, value: &str) -> AppResult<()> {
        let entry = Self::entry(key)?;
        entry.set_password(value).map_err(|e| {
            AppError::Security(format!(
                "Failed to save secret in {}: {e}. Make sure your OS keyring is unlocked.",
                self.backend_name()
            ))
        })
    }

    fn get_secret(&self, key: &str) -> AppResult<Option<String>> {
        let entry = Self::entry(key)?;
        match entry.get_password() {
            Ok(secret) => Ok(Some(secret)),
            Err(keyring::Error::NoEntry) => Ok(None),
            Err(e) => Err(AppError::Security(format!(
                "Failed to read secret from {}: {e}",
                self.backend_name()
            ))),
        }
    }

    fn delete_secret(&self, key: &str) -> AppResult<()> {
        let entry = Self::entry(key)?;
        match entry.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
            Err(e) => Err(AppError::Security(format!(
                "Failed to remove secret from {}: {e}",
                self.backend_name()
            ))),
        }
    }

    fn is_available(&self) -> bool {
        match Self::entry("paperpuff:health_probe") {
            Ok(entry) => match entry.get_password() {
                Ok(_) | Err(keyring::Error::NoEntry) => true,
                Err(_) => false,
            },
            Err(_) => false,
        }
    }
}

/// Thread-safe in-memory secret store strictly for automated tests.
#[derive(Default)]
pub struct InMemorySecretStore {
    values: Mutex<HashMap<String, String>>,
    available: bool,
}

impl InMemorySecretStore {
    pub fn new() -> Self {
        Self {
            values: Mutex::new(HashMap::new()),
            available: true,
        }
    }

    pub fn unavailable() -> Self {
        Self {
            values: Mutex::new(HashMap::new()),
            available: false,
        }
    }
}

impl SecretStore for InMemorySecretStore {
    fn backend_name(&self) -> &'static str {
        "In-Memory Test Secret Store"
    }

    fn set_secret(&self, key: &str, value: &str) -> AppResult<()> {
        if !self.available {
            return Err(AppError::Security("Secret store unavailable".into()));
        }
        let mut guard = self
            .values
            .lock()
            .map_err(|_| AppError::Internal("Secret store lock poisoned".into()))?;
        guard.insert(key.to_string(), value.to_string());
        Ok(())
    }

    fn get_secret(&self, key: &str) -> AppResult<Option<String>> {
        if !self.available {
            return Err(AppError::Security("Secret store unavailable".into()));
        }
        let guard = self
            .values
            .lock()
            .map_err(|_| AppError::Internal("Secret store lock poisoned".into()))?;
        Ok(guard.get(key).cloned())
    }

    fn delete_secret(&self, key: &str) -> AppResult<()> {
        if !self.available {
            return Err(AppError::Security("Secret store unavailable".into()));
        }
        let mut guard = self
            .values
            .lock()
            .map_err(|_| AppError::Internal("Secret store lock poisoned".into()))?;
        guard.remove(key);
        Ok(())
    }

    fn is_available(&self) -> bool {
        self.available
    }
}
