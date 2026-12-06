use std::sync::Arc;

use aes_gcm::aead::{Aead, KeyInit};
use aes_gcm::{Aes256Gcm, Nonce};
use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine;
use rand::RngCore;

use crate::error::{AppError, AppResult};
use crate::security::secrets::{SecretStore, DATA_ENCRYPTION_KEY_SLOT};

const ENVELOPE_PREFIX: &str = "enc:v1:";
const NONCE_LEN: usize = 12;
const KEY_LEN: usize = 32;

/// Encrypts and decrypts local user data payloads with AES-256-GCM using a 256-bit device key
/// managed by the OS secure credential store.
pub struct PayloadCipher {
    cipher: Option<Aes256Gcm>,
}

impl PayloadCipher {
    /// Initialize payload encryption using the OS secret store.
    /// If the OS secret store is available, a device-local 256-bit key is retrieved or generated
    /// and persisted inside the OS credential store.
    pub fn from_secret_store(secret_store: &Arc<dyn SecretStore>) -> Self {
        if !secret_store.is_available() {
            return Self { cipher: None };
        }

        let key_bytes = match secret_store.get_secret(DATA_ENCRYPTION_KEY_SLOT) {
            Ok(Some(encoded)) => match BASE64.decode(encoded.trim()) {
                Ok(bytes) if bytes.len() == KEY_LEN => Some(bytes),
                _ => None,
            },
            Ok(None) => {
                let mut key = [0u8; KEY_LEN];
                rand::rngs::OsRng.fill_bytes(&mut key);
                let encoded = BASE64.encode(key);
                match secret_store.set_secret(DATA_ENCRYPTION_KEY_SLOT, &encoded) {
                    Ok(()) => Some(key.to_vec()),
                    Err(_) => None,
                }
            }
            Err(_) => None,
        };

        let cipher = key_bytes.and_then(|bytes| Aes256Gcm::new_from_slice(&bytes).ok());
        Self { cipher }
    }

    pub fn is_encryption_active(&self) -> bool {
        self.cipher.is_some()
    }

    pub fn seal(&self, plaintext: &str) -> AppResult<String> {
        let Some(cipher) = &self.cipher else {
            return Ok(plaintext.to_string());
        };

        let mut nonce_bytes = [0u8; NONCE_LEN];
        rand::rngs::OsRng.fill_bytes(&mut nonce_bytes);
        let nonce = Nonce::from_slice(&nonce_bytes);

        let ciphertext = cipher
            .encrypt(nonce, plaintext.as_bytes())
            .map_err(|_| AppError::Security("Failed to encrypt local data payload.".into()))?;

        let mut combined = Vec::with_capacity(NONCE_LEN + ciphertext.len());
        combined.extend_from_slice(&nonce_bytes);
        combined.extend_from_slice(&ciphertext);

        Ok(format!("{ENVELOPE_PREFIX}{}", BASE64.encode(combined)))
    }

    pub fn open(&self, stored: &str) -> AppResult<String> {
        let Some(encoded) = stored.strip_prefix(ENVELOPE_PREFIX) else {
            return Ok(stored.to_string());
        };

        let Some(cipher) = &self.cipher else {
            return Err(AppError::Security(
                "Stored profile data is encrypted, but the OS credential store is locked or unavailable."
                    .into(),
            ));
        };

        let raw = BASE64.decode(encoded).map_err(|_| {
            AppError::Security("Stored encrypted payload is corrupted (invalid base64).".into())
        })?;

        if raw.len() <= NONCE_LEN {
            return Err(AppError::Security(
                "Stored encrypted payload is truncated.".into(),
            ));
        }

        let (nonce_bytes, ciphertext) = raw.split_at(NONCE_LEN);
        let nonce = Nonce::from_slice(nonce_bytes);

        let plaintext = cipher.decrypt(nonce, ciphertext).map_err(|_| {
            AppError::Security(
                "Could not decrypt local data payload. Check that your OS credential store key is intact."
                    .into(),
            )
        })?;

        String::from_utf8(plaintext)
            .map_err(|_| AppError::Security("Decrypted payload is not valid UTF-8.".into()))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::security::secrets::InMemorySecretStore;

    #[test]
    fn round_trips_encrypted_payload_with_os_key() {
        let store: Arc<dyn SecretStore> = Arc::new(InMemorySecretStore::new());
        let cipher = PayloadCipher::from_secret_store(&store);
        assert!(cipher.is_encryption_active());

        let sealed = cipher.seal("{\"name\":\"Ada Lovelace\"}").unwrap();
        assert!(sealed.starts_with(ENVELOPE_PREFIX));
        assert!(!sealed.contains("Ada Lovelace"));

        let opened = cipher.open(&sealed).unwrap();
        assert_eq!(opened, "{\"name\":\"Ada Lovelace\"}");
    }

    #[test]
    fn refuses_to_corrupt_encrypted_data_when_keyring_locked() {
        let store: Arc<dyn SecretStore> = Arc::new(InMemorySecretStore::new());
        let cipher = PayloadCipher::from_secret_store(&store);
        let sealed = cipher.seal("secret-data").unwrap();

        let locked_store: Arc<dyn SecretStore> = Arc::new(InMemorySecretStore::unavailable());
        let locked_cipher = PayloadCipher::from_secret_store(&locked_store);
        assert!(!locked_cipher.is_encryption_active());
        assert!(locked_cipher.open(&sealed).is_err());
    }
}
