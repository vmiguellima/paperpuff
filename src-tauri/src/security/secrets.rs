use std::collections::{BTreeMap, HashMap};
use std::fmt;
use std::sync::Mutex;

use serde::{Deserialize, Serialize};

use crate::error::{AppError, AppResult};

const SERVICE_NAME: &str = "me.paperpuff.app";

/// Single consolidated OS credential entry holding all Paperpuff secrets on platforms
/// whose credential store enforces per-item ACL prompts (macOS Keychain) or supports
/// arbitrarily sized secret payloads (Linux Secret Service).
#[cfg_attr(target_os = "windows", allow(dead_code))]
const VAULT_SLOT: &str = "paperpuff:vault";
#[cfg_attr(target_os = "windows", allow(dead_code))]
const VAULT_VERSION: u32 = 1;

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

/// Legacy individual OS credential slots created by earlier versions of Paperpuff before
/// secrets were consolidated into `VAULT_SLOT`.
///
/// Notes:
/// - `OAUTH_HOST_ID_SLOT` is intentionally excluded: it is only an opaque random UUID used
///   during interactive browser sign-in, so reading it on startup would add an extra macOS
///   Keychain prompt during migration. If needed later, a fresh host ID is stored in the vault.
/// - `provider_oauth_session_slot("openai")` is migrated before `provider_oauth_registration_slot`
///   so an active session can synthesize its registration record without reading a second
///   legacy Keychain item.
#[cfg_attr(target_os = "windows", allow(dead_code))]
fn known_legacy_slots() -> Vec<String> {
    vec![
        DATA_ENCRYPTION_KEY_SLOT.to_string(),
        provider_api_key_slot("openai"),
        provider_api_key_slot("anthropic"),
        provider_api_key_slot("gemini"),
        provider_api_key_slot("openai_compatible"),
        provider_oauth_session_slot("openai"),
        provider_oauth_registration_slot("openai"),
    ]
}

/// Low-level key/value interface over the native OS credential store.
trait KeyringBackend: Send + Sync {
    fn backend_name(&self) -> &'static str;
    fn get_raw(&self, account: &str) -> AppResult<Option<String>>;
    fn set_raw(&self, account: &str, value: &str) -> AppResult<()>;
    #[cfg_attr(not(target_os = "windows"), allow(dead_code))]
    fn delete_raw(&self, account: &str) -> AppResult<()>;
}

struct OsKeyringBackend;

impl OsKeyringBackend {
    fn entry(account: &str) -> AppResult<keyring::Entry> {
        keyring::Entry::new(SERVICE_NAME, account).map_err(|e| {
            AppError::Security(format!(
                "Could not initialize OS credential store entry: {e}"
            ))
        })
    }
}

impl KeyringBackend for OsKeyringBackend {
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

    fn get_raw(&self, account: &str) -> AppResult<Option<String>> {
        let entry = Self::entry(account)?;
        match entry.get_password() {
            Ok(secret) => Ok(Some(secret)),
            Err(keyring::Error::NoEntry) => Ok(None),
            Err(e) => Err(AppError::Security(format!(
                "Failed to read secret from {}: {e}",
                self.backend_name()
            ))),
        }
    }

    fn set_raw(&self, account: &str, value: &str) -> AppResult<()> {
        let entry = Self::entry(account)?;
        entry.set_password(value).map_err(|e| {
            AppError::Security(format!(
                "Failed to save secret in {}: {e}. Make sure your OS keyring is unlocked.",
                self.backend_name()
            ))
        })
    }

    fn delete_raw(&self, account: &str) -> AppResult<()> {
        let entry = Self::entry(account)?;
        match entry.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
            Err(e) => Err(AppError::Security(format!(
                "Failed to remove secret from {}: {e}",
                self.backend_name()
            ))),
        }
    }
}

#[cfg_attr(target_os = "windows", allow(dead_code))]
#[derive(Serialize, Deserialize)]
struct SecretVaultPayload {
    version: u32,
    entries: BTreeMap<String, String>,
}

impl fmt::Debug for SecretVaultPayload {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.debug_struct("SecretVaultPayload")
            .field("version", &self.version)
            .field("entry_count", &self.entries.len())
            .finish()
    }
}

#[cfg_attr(target_os = "windows", allow(dead_code))]
enum VaultState {
    Unloaded,
    Loaded(BTreeMap<String, String>),
    /// The OS credential store was locked or the user denied access during an earlier read.
    /// Passive reads (`get_secret`, `is_available`) short-circuit without re-prompting;
    /// explicit mutations (`set_secret`, `delete_secret`) retry loading first so unlocking the
    /// keyring later works safely without overwriting existing secrets.
    Unavailable(String),
}

/// Consolidates all Paperpuff secrets into a single OS credential entry (`paperpuff:vault`)
/// and caches the decrypted map in process memory for the lifetime of the app.
///
/// On macOS, Keychain ACL authorization is enforced per Keychain item. Storing all secrets
/// inside one item reduces Keychain password prompts from once per secret (3+ on startup)
/// to at most 1 (or 0 when "Always Allow" is granted or the binary is unchanged).
#[cfg_attr(target_os = "windows", allow(dead_code))]
struct VaultSecretStore<B: KeyringBackend> {
    backend: B,
    legacy_slots: Vec<String>,
    state: Mutex<VaultState>,
}

#[cfg_attr(target_os = "windows", allow(dead_code))]
impl<B: KeyringBackend> VaultSecretStore<B> {
    fn new(backend: B, legacy_slots: Vec<String>) -> Self {
        Self {
            backend,
            legacy_slots,
            state: Mutex::new(VaultState::Unloaded),
        }
    }

    fn persist_entries(&self, entries: &BTreeMap<String, String>) -> AppResult<()> {
        let payload = SecretVaultPayload {
            version: VAULT_VERSION,
            entries: entries.clone(),
        };
        let serialized = serde_json::to_string(&payload).map_err(|e| {
            AppError::Security(format!("Failed to serialize secret vault payload: {e}"))
        })?;
        self.backend.set_raw(VAULT_SLOT, &serialized)
    }

    fn ensure_loaded<'a>(
        &self,
        state: &'a mut VaultState,
        retry_if_unavailable: bool,
    ) -> AppResult<&'a mut BTreeMap<String, String>> {
        match state {
            VaultState::Loaded(_) => {}
            VaultState::Unavailable(reason) if !retry_if_unavailable => {
                return Err(AppError::Security(reason.clone()));
            }
            VaultState::Unloaded | VaultState::Unavailable(_) => {
                let loaded = self.load_or_migrate_from_backend();
                match loaded {
                    Ok(entries) => {
                        *state = VaultState::Loaded(entries);
                    }
                    Err(err) => {
                        *state = VaultState::Unavailable(err.to_string());
                        return Err(err);
                    }
                }
            }
        }

        match state {
            VaultState::Loaded(entries) => Ok(entries),
            _ => unreachable!("VaultState must be Loaded after successful load"),
        }
    }

    fn load_or_migrate_from_backend(&self) -> AppResult<BTreeMap<String, String>> {
        if let Some(raw) = self.backend.get_raw(VAULT_SLOT)? {
            let payload = serde_json::from_str::<SecretVaultPayload>(&raw).map_err(|e| {
                AppError::Security(format!(
                    "Saved secret vault in {} could not be decoded: {e}",
                    self.backend.backend_name()
                ))
            })?;
            if payload.version != VAULT_VERSION {
                return Err(AppError::Security(format!(
                    "Unsupported secret vault version {} in {}.",
                    payload.version,
                    self.backend.backend_name()
                )));
            }
            return Ok(payload.entries);
        }

        // One-time migration from earlier Paperpuff versions that stored each secret
        // in its own Keychain entry. If any legacy read fails (e.g., user clicked Deny),
        // abort without writing a partial vault so existing keys are never lost.
        let mut migrated = BTreeMap::new();
        for slot in &self.legacy_slots {
            if migrated.contains_key(slot) {
                continue;
            }
            if let Some(value) = self.backend.get_raw(slot)? {
                if let Some(provider_id) = slot
                    .strip_prefix("provider:")
                    .and_then(|rest| rest.strip_suffix(":oauth_session"))
                {
                    if let Ok(session) =
                        serde_json::from_str::<crate::auth::session::OAuthSecretSession>(&value)
                    {
                        let reg = crate::auth::session::OAuthClientRegistration {
                            client_id: session.client_id,
                            account_id: Some(session.account_id),
                            email: session.email,
                            needs_reauth: false,
                        };
                        if let Ok(reg_json) = serde_json::to_string(&reg) {
                            migrated.insert(
                                provider_oauth_registration_slot(provider_id),
                                reg_json,
                            );
                        }
                    }
                }
                migrated.insert(slot.clone(), value);
            }
        }

        if !migrated.is_empty() {
            // Persist the consolidated vault immediately so future launches only touch
            // `VAULT_SLOT`. Legacy items are intentionally not deleted during migration:
            // macOS `keyring::Entry::delete_credential` reads each password first via
            // `find_generic_password`, which would cause a second wave of Keychain prompts
            // if the user clicked "Allow" instead of "Always Allow".
            self.persist_entries(&migrated)?;
        }

        Ok(migrated)
    }
}

impl<B: KeyringBackend> SecretStore for VaultSecretStore<B> {
    fn backend_name(&self) -> &'static str {
        self.backend.backend_name()
    }

    fn set_secret(&self, key: &str, value: &str) -> AppResult<()> {
        let mut state = self
            .state
            .lock()
            .map_err(|_| AppError::Internal("Secret store lock poisoned".into()))?;
        let entries = self.ensure_loaded(&mut state, true)?;
        if entries.get(key).map(String::as_str) == Some(value) {
            return Ok(());
        }

        let previous = entries.insert(key.to_string(), value.to_string());
        if let Err(err) = self.persist_entries(entries) {
            match previous {
                Some(old) => {
                    entries.insert(key.to_string(), old);
                }
                None => {
                    entries.remove(key);
                }
            }
            return Err(err);
        }

        Ok(())
    }

    fn get_secret(&self, key: &str) -> AppResult<Option<String>> {
        let mut state = self
            .state
            .lock()
            .map_err(|_| AppError::Internal("Secret store lock poisoned".into()))?;
        let entries = self.ensure_loaded(&mut state, false)?;
        Ok(entries.get(key).cloned())
    }

    fn delete_secret(&self, key: &str) -> AppResult<()> {
        let mut state = self
            .state
            .lock()
            .map_err(|_| AppError::Internal("Secret store lock poisoned".into()))?;
        let entries = self.ensure_loaded(&mut state, true)?;
        let Some(previous) = entries.remove(key) else {
            return Ok(());
        };

        if let Err(err) = self.persist_entries(entries) {
            entries.insert(key.to_string(), previous);
            return Err(err);
        }

        Ok(())
    }

    fn is_available(&self) -> bool {
        let Ok(mut state) = self.state.lock() else {
            return false;
        };
        self.ensure_loaded(&mut state, false).is_ok()
    }
}

#[cfg_attr(not(target_os = "windows"), allow(dead_code))]
#[derive(Default)]
struct PerKeyCache {
    entries: HashMap<String, Option<String>>,
    available: Option<bool>,
}

/// Per-key cached credential store used on Windows Credential Manager, where each
/// generic credential blob is limited to `CRED_MAX_CREDENTIAL_BLOB_SIZE` (2560 bytes)
/// and access does not prompt for a password.
#[cfg_attr(not(target_os = "windows"), allow(dead_code))]
struct CachedPerKeySecretStore<B: KeyringBackend> {
    backend: B,
    cache: Mutex<PerKeyCache>,
}

#[cfg_attr(not(target_os = "windows"), allow(dead_code))]
impl<B: KeyringBackend> CachedPerKeySecretStore<B> {
    fn new(backend: B) -> Self {
        Self {
            backend,
            cache: Mutex::new(PerKeyCache::default()),
        }
    }
}

impl<B: KeyringBackend> SecretStore for CachedPerKeySecretStore<B> {
    fn backend_name(&self) -> &'static str {
        self.backend.backend_name()
    }

    fn set_secret(&self, key: &str, value: &str) -> AppResult<()> {
        let mut cache = self
            .cache
            .lock()
            .map_err(|_| AppError::Internal("Secret store lock poisoned".into()))?;
        if cache
            .entries
            .get(key)
            .and_then(|v| v.as_deref())
            == Some(value)
        {
            return Ok(());
        }
        self.backend.set_raw(key, value)?;
        cache.entries.insert(key.to_string(), Some(value.to_string()));
        cache.available = Some(true);
        Ok(())
    }

    fn get_secret(&self, key: &str) -> AppResult<Option<String>> {
        let mut cache = self
            .cache
            .lock()
            .map_err(|_| AppError::Internal("Secret store lock poisoned".into()))?;
        if let Some(cached) = cache.entries.get(key) {
            return Ok(cached.clone());
        }
        match self.backend.get_raw(key) {
            Ok(value) => {
                cache.entries.insert(key.to_string(), value.clone());
                cache.available = Some(true);
                Ok(value)
            }
            Err(err) => {
                cache.available = Some(false);
                Err(err)
            }
        }
    }

    fn delete_secret(&self, key: &str) -> AppResult<()> {
        let mut cache = self
            .cache
            .lock()
            .map_err(|_| AppError::Internal("Secret store lock poisoned".into()))?;
        self.backend.delete_raw(key)?;
        cache.entries.insert(key.to_string(), None);
        cache.available = Some(true);
        Ok(())
    }

    fn is_available(&self) -> bool {
        let Ok(mut cache) = self.cache.lock() else {
            return false;
        };
        if let Some(available) = cache.available {
            return available;
        }
        let available = self.backend.get_raw("paperpuff:health_probe").is_ok();
        cache.available = Some(available);
        available
    }
}

/// OS-native secure credential store backed by:
/// - macOS Keychain (`apple-native`, consolidated into a single vault entry)
/// - Windows Credential Manager (`windows-native`, cached per-key entries)
/// - Linux Secret Service (`sync-secret-service`, consolidated into a single vault entry)
pub struct OsKeyringSecretStore {
    #[cfg(not(target_os = "windows"))]
    inner: VaultSecretStore<OsKeyringBackend>,
    #[cfg(target_os = "windows")]
    inner: CachedPerKeySecretStore<OsKeyringBackend>,
}

impl OsKeyringSecretStore {
    pub fn new() -> Self {
        #[cfg(not(target_os = "windows"))]
        {
            Self {
                inner: VaultSecretStore::new(OsKeyringBackend, known_legacy_slots()),
            }
        }
        #[cfg(target_os = "windows")]
        {
            Self {
                inner: CachedPerKeySecretStore::new(OsKeyringBackend),
            }
        }
    }
}

impl Default for OsKeyringSecretStore {
    fn default() -> Self {
        Self::new()
    }
}

impl SecretStore for OsKeyringSecretStore {
    fn backend_name(&self) -> &'static str {
        self.inner.backend_name()
    }

    fn set_secret(&self, key: &str, value: &str) -> AppResult<()> {
        self.inner.set_secret(key, value)
    }

    fn get_secret(&self, key: &str) -> AppResult<Option<String>> {
        self.inner.get_secret(key)
    }

    fn delete_secret(&self, key: &str) -> AppResult<()> {
        self.inner.delete_secret(key)
    }

    fn is_available(&self) -> bool {
        self.inner.is_available()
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

#[cfg(test)]
mod tests {
    use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
    use std::sync::Arc;

    use super::*;

    #[derive(Default)]
    struct MockKeyringBackend {
        data: Mutex<HashMap<String, String>>,
        get_calls: AtomicUsize,
        set_calls: AtomicUsize,
        delete_calls: AtomicUsize,
        /// Counts reads of entries that actually exist (the exact calls that trigger macOS Keychain prompts).
        existing_entry_reads: AtomicUsize,
        fail_reads: AtomicBool,
        fail_writes: AtomicBool,
        fail_on_account: Mutex<Option<String>>,
    }

    impl MockKeyringBackend {
        fn with_entries(entries: &[(&str, &str)]) -> Arc<Self> {
            let backend = Arc::new(Self::default());
            {
                let mut guard = backend.data.lock().unwrap();
                for (k, v) in entries {
                    guard.insert((*k).to_string(), (*v).to_string());
                }
            }
            backend
        }

        fn reset_counts(&self) {
            self.get_calls.store(0, Ordering::SeqCst);
            self.set_calls.store(0, Ordering::SeqCst);
            self.delete_calls.store(0, Ordering::SeqCst);
            self.existing_entry_reads.store(0, Ordering::SeqCst);
        }
    }

    impl KeyringBackend for Arc<MockKeyringBackend> {
        fn backend_name(&self) -> &'static str {
            "Mock Keychain"
        }

        fn get_raw(&self, account: &str) -> AppResult<Option<String>> {
            self.get_calls.fetch_add(1, Ordering::SeqCst);
            if self.fail_reads.load(Ordering::SeqCst)
                || self.fail_on_account.lock().unwrap().as_deref() == Some(account)
            {
                return Err(AppError::Security("Keychain access denied".into()));
            }
            let guard = self.data.lock().unwrap();
            let found = guard.get(account).cloned();
            if found.is_some() {
                self.existing_entry_reads.fetch_add(1, Ordering::SeqCst);
            }
            Ok(found)
        }

        fn set_raw(&self, account: &str, value: &str) -> AppResult<()> {
            self.set_calls.fetch_add(1, Ordering::SeqCst);
            if self.fail_writes.load(Ordering::SeqCst) {
                return Err(AppError::Security("Keychain write failed".into()));
            }
            self.data
                .lock()
                .unwrap()
                .insert(account.to_string(), value.to_string());
            Ok(())
        }

        fn delete_raw(&self, account: &str) -> AppResult<()> {
            self.delete_calls.fetch_add(1, Ordering::SeqCst);
            self.data.lock().unwrap().remove(account);
            Ok(())
        }
    }

    #[test]
    fn vault_reads_keychain_only_once_across_all_startup_lookups() {
        let backend = MockKeyringBackend::with_entries(&[]);
        {
            // Seed a consolidated vault as if saved by a previous run.
            let initial = VaultSecretStore::new(Arc::clone(&backend), known_legacy_slots());
            initial
                .set_secret(DATA_ENCRYPTION_KEY_SLOT, "enc-key-123")
                .unwrap();
            initial
                .set_secret(&provider_oauth_registration_slot("openai"), "{\"clientId\":\"c1\"}")
                .unwrap();
            initial
                .set_secret(&provider_oauth_session_slot("openai"), "{\"accessToken\":\"t1\"}")
                .unwrap();
            initial
                .set_secret(&provider_api_key_slot("anthropic"), "sk-ant-123")
                .unwrap();
        }
        backend.reset_counts();

        // Simulate a fresh app launch reading every secret on startup + runtime.
        let store = VaultSecretStore::new(Arc::clone(&backend), known_legacy_slots());
        assert_eq!(
            store.get_secret(DATA_ENCRYPTION_KEY_SLOT).unwrap().as_deref(),
            Some("enc-key-123")
        );
        assert!(store.is_available());
        assert_eq!(
            store
                .get_secret(&provider_oauth_registration_slot("openai"))
                .unwrap()
                .as_deref(),
            Some("{\"clientId\":\"c1\"}")
        );
        assert_eq!(
            store
                .get_secret(&provider_oauth_session_slot("openai"))
                .unwrap()
                .as_deref(),
            Some("{\"accessToken\":\"t1\"}")
        );
        assert_eq!(
            store
                .get_secret(&provider_api_key_slot("anthropic"))
                .unwrap()
                .as_deref(),
            Some("sk-ant-123")
        );
        assert_eq!(
            store.get_secret(&provider_api_key_slot("openai")).unwrap(),
            None
        );
        assert!(store.is_available());

        // Across all 7 lookups + availability checks, only ONE Keychain read occurred.
        assert_eq!(backend.get_calls.load(Ordering::SeqCst), 1);
        assert_eq!(backend.existing_entry_reads.load(Ordering::SeqCst), 1);
        assert_eq!(backend.set_calls.load(Ordering::SeqCst), 0);
    }

    #[test]
    fn vault_migrates_legacy_entries_once_without_deleting_via_prompting_reads() {
        let backend = MockKeyringBackend::with_entries(&[
            (DATA_ENCRYPTION_KEY_SLOT, "legacy-enc-key"),
            (&provider_oauth_registration_slot("openai"), "legacy-reg"),
            (&provider_oauth_session_slot("openai"), "legacy-session"),
            (&provider_api_key_slot("openai"), "sk-legacy"),
        ]);

        // First launch after upgrade migrates all legacy keys into the single vault.
        let first_launch = VaultSecretStore::new(Arc::clone(&backend), known_legacy_slots());
        assert_eq!(
            first_launch
                .get_secret(DATA_ENCRYPTION_KEY_SLOT)
                .unwrap()
                .as_deref(),
            Some("legacy-enc-key")
        );
        assert_eq!(
            first_launch
                .get_secret(&provider_oauth_session_slot("openai"))
                .unwrap()
                .as_deref(),
            Some("legacy-session")
        );
        assert_eq!(
            first_launch
                .get_secret(&provider_oauth_registration_slot("openai"))
                .unwrap()
                .as_deref(),
            Some("legacy-reg")
        );
        assert_eq!(
            first_launch
                .get_secret(&provider_api_key_slot("openai"))
                .unwrap()
                .as_deref(),
            Some("sk-legacy")
        );
        // Must NOT call delete_raw on legacy items (macOS delete reads password again).
        assert_eq!(backend.delete_calls.load(Ordering::SeqCst), 0);
        assert!(backend.data.lock().unwrap().contains_key(VAULT_SLOT));

        // Second launch reads ONLY the single consolidated vault entry (1 Keychain read total).
        backend.reset_counts();
        let second_launch = VaultSecretStore::new(Arc::clone(&backend), known_legacy_slots());
        assert_eq!(
            second_launch
                .get_secret(DATA_ENCRYPTION_KEY_SLOT)
                .unwrap()
                .as_deref(),
            Some("legacy-enc-key")
        );
        assert_eq!(
            second_launch
                .get_secret(&provider_oauth_session_slot("openai"))
                .unwrap()
                .as_deref(),
            Some("legacy-session")
        );
        assert_eq!(
            second_launch
                .get_secret(&provider_oauth_registration_slot("openai"))
                .unwrap()
                .as_deref(),
            Some("legacy-reg")
        );
        assert_eq!(backend.get_calls.load(Ordering::SeqCst), 1);
        assert_eq!(backend.existing_entry_reads.load(Ordering::SeqCst), 1);
    }

    #[test]
    fn vault_migration_skips_host_id_and_synthesizes_registration_from_session() {
        use crate::auth::session::{OAuthClientRegistration, OAuthSecretSession};

        let session = OAuthSecretSession {
            provider_id: "openai".into(),
            account_id: "sub_legacy".into(),
            client_id: "client_legacy".into(),
            email: Some("ada@example.com".into()),
            display_name: Some("Ada".into()),
            issuer: "https://auth.openai.com".into(),
            access_token: "tok_access".into(),
            refresh_token: Some("tok_refresh".into()),
            id_token: None,
            token_type: "Bearer".into(),
            expires_at_epoch: chrono::Utc::now().timestamp() + 3600,
            scopes: vec!["openid".into()],
            plan_usage_enabled: true,
            saved_at: chrono::Utc::now().to_rfc3339(),
        };
        let session_json = serde_json::to_string(&session).unwrap();

        let backend = MockKeyringBackend::with_entries(&[
            (DATA_ENCRYPTION_KEY_SLOT, "legacy-enc-key"),
            (OAUTH_HOST_ID_SLOT, "urn:uuid:old-host-id"),
            (&provider_oauth_session_slot("openai"), &session_json),
            (
                &provider_oauth_registration_slot("openai"),
                "{\"clientId\":\"client_legacy\",\"accountId\":\"sub_legacy\",\"email\":\"ada@example.com\",\"needsReauth\":false}",
            ),
        ]);

        let first_launch = VaultSecretStore::new(Arc::clone(&backend), known_legacy_slots());
        assert_eq!(
            first_launch
                .get_secret(DATA_ENCRYPTION_KEY_SLOT)
                .unwrap()
                .as_deref(),
            Some("legacy-enc-key")
        );
        // Only data_encryption_key + oauth_session should have been read (2 prompts, not 4!).
        assert_eq!(backend.existing_entry_reads.load(Ordering::SeqCst), 2);

        // Registration was synthesized directly from the migrated session without reading the legacy slot.
        let reg_raw = first_launch
            .get_secret(&provider_oauth_registration_slot("openai"))
            .unwrap()
            .expect("registration should be synthesized from session");
        let reg: OAuthClientRegistration = serde_json::from_str(&reg_raw).unwrap();
        assert_eq!(reg.client_id, "client_legacy");
        assert_eq!(reg.account_id.as_deref(), Some("sub_legacy"));
        assert_eq!(reg.email.as_deref(), Some("ada@example.com"));
        assert!(!reg.needs_reauth);

        // Next launch reads only the single consolidated vault item.
        backend.reset_counts();
        let second_launch = VaultSecretStore::new(Arc::clone(&backend), known_legacy_slots());
        assert_eq!(
            second_launch
                .get_secret(DATA_ENCRYPTION_KEY_SLOT)
                .unwrap()
                .as_deref(),
            Some("legacy-enc-key")
        );
        assert_eq!(backend.get_calls.load(Ordering::SeqCst), 1);
        assert_eq!(backend.existing_entry_reads.load(Ordering::SeqCst), 1);
    }

    #[test]
    fn vault_aborts_migration_if_legacy_read_is_denied() {
        let backend = MockKeyringBackend::with_entries(&[
            (DATA_ENCRYPTION_KEY_SLOT, "legacy-enc-key"),
            (&provider_oauth_session_slot("openai"), "legacy-session"),
        ]);
        *backend.fail_on_account.lock().unwrap() = Some(DATA_ENCRYPTION_KEY_SLOT.to_string());

        let store = VaultSecretStore::new(Arc::clone(&backend), known_legacy_slots());
        assert!(store.get_secret(DATA_ENCRYPTION_KEY_SLOT).is_err());
        // Must NOT have written a partial vault missing the encryption key.
        assert!(!backend.data.lock().unwrap().contains_key(VAULT_SLOT));

        // Passive follow-up startup checks must not re-prompt after denial.
        let calls_after_denial = backend.get_calls.load(Ordering::SeqCst);
        assert!(!store.is_available());
        assert!(store.get_secret(&provider_oauth_session_slot("openai")).is_err());
        assert_eq!(backend.get_calls.load(Ordering::SeqCst), calls_after_denial);
    }

    #[test]
    fn vault_does_not_overwrite_existing_vault_when_read_is_denied_and_recovers_on_unlock() {
        let backend = MockKeyringBackend::with_entries(&[]);
        {
            let seed = VaultSecretStore::new(Arc::clone(&backend), known_legacy_slots());
            seed.set_secret(DATA_ENCRYPTION_KEY_SLOT, "original-key")
                .unwrap();
        }
        backend.reset_counts();
        backend.fail_reads.store(true, Ordering::SeqCst);

        let store = VaultSecretStore::new(Arc::clone(&backend), known_legacy_slots());
        assert!(store.get_secret(DATA_ENCRYPTION_KEY_SLOT).is_err());
        assert!(!store.is_available());
        // Only 1 attempted read even after is_available() and another get_secret().
        assert!(store.get_secret(&provider_api_key_slot("openai")).is_err());
        assert_eq!(backend.get_calls.load(Ordering::SeqCst), 1);
        assert_eq!(backend.set_calls.load(Ordering::SeqCst), 0);

        // Explicit write while still locked must fail without clobbering the vault.
        assert!(store
            .set_secret(&provider_api_key_slot("openai"), "sk-new")
            .is_err());
        assert_eq!(backend.set_calls.load(Ordering::SeqCst), 0);

        // Once unlocked, explicit write reloads existing vault first so original-key is preserved.
        backend.fail_reads.store(false, Ordering::SeqCst);
        store
            .set_secret(&provider_api_key_slot("openai"), "sk-new")
            .unwrap();
        assert!(store.is_available());
        assert_eq!(
            store.get_secret(DATA_ENCRYPTION_KEY_SLOT).unwrap().as_deref(),
            Some("original-key")
        );
        assert_eq!(
            store
                .get_secret(&provider_api_key_slot("openai"))
                .unwrap()
                .as_deref(),
            Some("sk-new")
        );
    }

    #[test]
    fn vault_rolls_back_cache_on_write_failure_and_skips_noop_writes() {
        let backend = MockKeyringBackend::with_entries(&[]);
        let store = VaultSecretStore::new(Arc::clone(&backend), known_legacy_slots());
        store.set_secret("k1", "v1").unwrap();
        assert_eq!(backend.set_calls.load(Ordering::SeqCst), 1);

        // Writing the identical value is a no-op.
        store.set_secret("k1", "v1").unwrap();
        assert_eq!(backend.set_calls.load(Ordering::SeqCst), 1);

        // Failed update rolls back in-memory cache.
        backend.fail_writes.store(true, Ordering::SeqCst);
        assert!(store.set_secret("k1", "v2").is_err());
        assert_eq!(store.get_secret("k1").unwrap().as_deref(), Some("v1"));
        assert!(store.delete_secret("k1").is_err());
        assert_eq!(store.get_secret("k1").unwrap().as_deref(), Some("v1"));

        // Deleting a non-existent key is a no-op.
        assert!(store.delete_secret("missing").is_ok());
    }

    #[test]
    fn cached_per_key_store_caches_hits_misses_and_availability() {
        let backend = MockKeyringBackend::with_entries(&[(DATA_ENCRYPTION_KEY_SLOT, "win-key")]);
        let store = CachedPerKeySecretStore::new(Arc::clone(&backend));

        assert_eq!(
            store.get_secret(DATA_ENCRYPTION_KEY_SLOT).unwrap().as_deref(),
            Some("win-key")
        );
        assert_eq!(
            store.get_secret(DATA_ENCRYPTION_KEY_SLOT).unwrap().as_deref(),
            Some("win-key")
        );
        // Availability is already known from the successful read - no extra probe.
        assert!(store.is_available());
        assert_eq!(backend.get_calls.load(Ordering::SeqCst), 1);

        // Missing keys are cached too.
        assert_eq!(store.get_secret("missing").unwrap(), None);
        assert_eq!(store.get_secret("missing").unwrap(), None);
        assert_eq!(backend.get_calls.load(Ordering::SeqCst), 2);

        store.set_secret("missing", "val").unwrap();
        assert_eq!(store.get_secret("missing").unwrap().as_deref(), Some("val"));
        store.delete_secret("missing").unwrap();
        assert_eq!(store.get_secret("missing").unwrap(), None);
    }

    #[test]
    fn end_to_end_startup_sequence_reads_keychain_only_once() {
        use tempfile::tempdir;

        use crate::ai::registry::ProviderRegistry;
        use crate::auth::registry::OAuthProviderRegistry;
        use crate::auth::session::{OAuthClientRegistration, OAuthSecretSession};
        use crate::pdf::registry::PdfLayoutRegistry;
        use crate::services::{oauth_service, settings_service, AppServices};
        use crate::storage::repository::StorageRepository;
        use crate::storage::sqlite::SqliteRepository;

        let dir = tempdir().unwrap();
        let db_path = dir.path().join("paperpuff.db");
        let backend = MockKeyringBackend::with_entries(&[]);

        // First run: initializes DB encryption key + OAuth session + OAuth registration + API key.
        {
            let store: Arc<dyn SecretStore> =
                Arc::new(VaultSecretStore::new(Arc::clone(&backend), known_legacy_slots()));
            let _repo = SqliteRepository::open(db_path.clone(), &store).unwrap();
            let session = OAuthSecretSession {
                provider_id: "openai".into(),
                account_id: "sub_1".into(),
                client_id: "client_1".into(),
                email: Some("ada@example.com".into()),
                display_name: Some("Ada".into()),
                issuer: "https://auth.openai.com".into(),
                access_token: "tok_access".into(),
                refresh_token: Some("tok_refresh".into()),
                id_token: None,
                token_type: "Bearer".into(),
                expires_at_epoch: chrono::Utc::now().timestamp() + 3600,
                scopes: vec!["openid".into()],
                plan_usage_enabled: true,
                saved_at: chrono::Utc::now().to_rfc3339(),
            };
            let reg = OAuthClientRegistration {
                client_id: "client_1".into(),
                account_id: Some("sub_1".into()),
                email: Some("ada@example.com".into()),
                needs_reauth: false,
            };
            store
                .set_secret(
                    &provider_oauth_session_slot("openai"),
                    &serde_json::to_string(&session).unwrap(),
                )
                .unwrap();
            store
                .set_secret(
                    &provider_oauth_registration_slot("openai"),
                    &serde_json::to_string(&reg).unwrap(),
                )
                .unwrap();
            store
                .set_secret(&provider_api_key_slot("anthropic"), "sk-ant-test")
                .unwrap();
        }

        // Second run: full app startup (SqliteRepository::open + bootstrap IPC calls).
        backend.reset_counts();
        let store: Arc<dyn SecretStore> =
            Arc::new(VaultSecretStore::new(Arc::clone(&backend), known_legacy_slots()));
        let storage: Arc<dyn StorageRepository> =
            Arc::new(SqliteRepository::open(db_path, &store).unwrap());
        let services = AppServices::new(
            storage,
            store,
            Arc::new(ProviderRegistry::with_defaults()),
            Arc::new(OAuthProviderRegistry::with_defaults()),
            Arc::new(PdfLayoutRegistry::with_defaults()),
        );

        let key_statuses = settings_service::list_api_key_statuses(&services);
        let oauth_statuses = oauth_service::list_oauth_statuses(&services);
        let security_status = settings_service::get_security_status(&services);

        assert!(security_status.credential_store_available);
        assert!(security_status.data_encrypted_at_rest);
        assert!(oauth_statuses[0].connected);
        assert!(key_statuses
            .iter()
            .any(|k| k.provider_id == "anthropic" && k.configured));
        assert_eq!(backend.get_calls.load(Ordering::SeqCst), 1);
        assert_eq!(backend.existing_entry_reads.load(Ordering::SeqCst), 1);
        assert_eq!(backend.set_calls.load(Ordering::SeqCst), 0);
    }
}
