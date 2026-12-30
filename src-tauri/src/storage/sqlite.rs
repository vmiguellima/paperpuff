use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

use chrono::Utc;
use rusqlite::{params, Connection, OptionalExtension};

use crate::domain::application::{ApplicationRecord, ApplicationSummary};
use crate::domain::cv::GeneralCvRecord;
use crate::domain::profile::{ProfileRecord, UserProfile};
use crate::domain::settings::AppSettings;
use crate::domain::template::CustomCvTemplate;
use crate::error::{AppError, AppResult};
use crate::security::crypto::PayloadCipher;
use crate::security::secrets::SecretStore;
use crate::storage::migrations::run_migrations;
use crate::storage::repository::StorageRepository;

/// Local SQLite repository with strict owner-only filesystem permissions (0700/0600 on Unix)
/// and AES-256-GCM payload encryption backed by the OS secure credential store.
pub struct SqliteRepository {
    conn: Mutex<Connection>,
    cipher: PayloadCipher,
    db_path: PathBuf,
}

impl SqliteRepository {
    pub fn open(db_path: PathBuf, secret_store: &Arc<dyn SecretStore>) -> AppResult<Self> {
        if let Some(parent) = db_path.parent() {
            fs::create_dir_all(parent)
                .map_err(|e| AppError::Storage(format!("Failed to create app data directory: {e}")))?;
            set_owner_only_dir_permissions(parent);
        }

        let conn = Connection::open(&db_path)
            .map_err(|e| AppError::Storage(format!("Failed to open SQLite database: {e}")))?;

        set_owner_only_file_permissions(&db_path);
        run_migrations(&conn)?;

        let cipher = PayloadCipher::from_secret_store(secret_store);

        Ok(Self {
            conn: Mutex::new(conn),
            cipher,
            db_path,
        })
    }

    fn lock_conn(&self) -> AppResult<std::sync::MutexGuard<'_, Connection>> {
        self.conn
            .lock()
            .map_err(|_| AppError::Internal("Database connection lock poisoned".into()))
    }
}

impl StorageRepository for SqliteRepository {
    fn get_profile(&self) -> AppResult<UserProfile> {
        let conn = self.lock_conn()?;
        let stored: Option<String> = conn
            .query_row(
                "SELECT payload FROM user_profile WHERE id = 1",
                [],
                |row| row.get(0),
            )
            .optional()
            .map_err(|e| AppError::Storage(format!("Failed to load profile: {e}")))?;

        match stored {
            Some(raw) => {
                let decrypted = self.cipher.open(&raw)?;
                serde_json::from_str(&decrypted)
                    .map_err(|e| AppError::Storage(format!("Failed to parse saved profile: {e}")))
            }
            None => Ok(UserProfile::default()),
        }
    }

    fn save_profile(&self, profile: &UserProfile) -> AppResult<()> {
        let json = serde_json::to_string(profile)
            .map_err(|e| AppError::Storage(format!("Failed to serialize profile: {e}")))?;
        let sealed = self.cipher.seal(&json)?;
        let now = Utc::now().to_rfc3339();

        let conn = self.lock_conn()?;
        conn.execute(
            r#"
            INSERT INTO user_profile (id, payload, updated_at)
            VALUES (1, ?1, ?2)
            ON CONFLICT(id) DO UPDATE SET
                payload = excluded.payload,
                updated_at = excluded.updated_at
            "#,
            params![sealed, now],
        )
        .map_err(|e| AppError::Storage(format!("Failed to save profile: {e}")))?;

        set_owner_only_file_permissions(&self.db_path);
        Ok(())
    }

    fn list_profiles(&self) -> AppResult<Vec<ProfileRecord>> {
        let conn = self.lock_conn()?;
        let mut stmt = conn
            .prepare("SELECT payload FROM user_profiles ORDER BY is_primary DESC, updated_at DESC")
            .map_err(|e| AppError::Storage(format!("Failed to query profiles: {e}")))?;

        let rows = stmt
            .query_map([], |row| row.get::<_, String>(0))
            .map_err(|e| AppError::Storage(format!("Failed to read profiles: {e}")))?;

        let mut records = Vec::new();
        for row in rows {
            let stored = row.map_err(|e| AppError::Storage(format!("Row read error: {e}")))?;
            let decrypted = self.cipher.open(&stored)?;
            let record: ProfileRecord = serde_json::from_str(&decrypted)
                .map_err(|e| AppError::Storage(format!("Failed to parse profile record: {e}")))?;
            records.push(record);
        }

        Ok(records)
    }

    fn get_profile_record(&self, id: &str) -> AppResult<Option<ProfileRecord>> {
        let conn = self.lock_conn()?;
        let stored: Option<String> = conn
            .query_row(
                "SELECT payload FROM user_profiles WHERE id = ?1",
                params![id],
                |row| row.get(0),
            )
            .optional()
            .map_err(|e| AppError::Storage(format!("Failed to load profile record: {e}")))?;

        match stored {
            Some(raw) => {
                let decrypted = self.cipher.open(&raw)?;
                let record = serde_json::from_str(&decrypted).map_err(|e| {
                    AppError::Storage(format!("Failed to parse profile record: {e}"))
                })?;
                Ok(Some(record))
            }
            None => Ok(None),
        }
    }

    fn get_profile_by_language(&self, language_code: &str) -> AppResult<Option<ProfileRecord>> {
        let conn = self.lock_conn()?;
        let stored: Option<String> = conn
            .query_row(
                "SELECT payload FROM user_profiles WHERE language_code = ?1",
                params![language_code.trim().to_ascii_lowercase()],
                |row| row.get(0),
            )
            .optional()
            .map_err(|e| AppError::Storage(format!("Failed to load language profile: {e}")))?;

        match stored {
            Some(raw) => {
                let decrypted = self.cipher.open(&raw)?;
                let record = serde_json::from_str(&decrypted).map_err(|e| {
                    AppError::Storage(format!("Failed to parse profile record: {e}"))
                })?;
                Ok(Some(record))
            }
            None => Ok(None),
        }
    }

    fn save_profile_record(&self, record: &ProfileRecord) -> AppResult<()> {
        let json = serde_json::to_string(record)
            .map_err(|e| AppError::Storage(format!("Failed to serialize profile record: {e}")))?;
        let sealed = self.cipher.seal(&json)?;

        let conn = self.lock_conn()?;
        conn.execute(
            r#"
            INSERT INTO user_profiles (id, language_code, is_primary, updated_at, payload)
            VALUES (?1, ?2, ?3, ?4, ?5)
            ON CONFLICT(id) DO UPDATE SET
                language_code = excluded.language_code,
                is_primary = excluded.is_primary,
                updated_at = excluded.updated_at,
                payload = excluded.payload
            "#,
            params![
                record.id,
                record.language_code,
                if record.is_primary { 1_i64 } else { 0_i64 },
                record.updated_at,
                sealed
            ],
        )
        .map_err(|e| AppError::Storage(format!("Failed to save profile record: {e}")))?;

        set_owner_only_file_permissions(&self.db_path);
        Ok(())
    }

    fn delete_profile_record(&self, id: &str) -> AppResult<bool> {
        let conn = self.lock_conn()?;
        let affected = conn
            .execute("DELETE FROM user_profiles WHERE id = ?1", params![id])
            .map_err(|e| AppError::Storage(format!("Failed to delete profile record: {e}")))?;
        Ok(affected > 0)
    }

    fn list_applications(&self) -> AppResult<Vec<ApplicationSummary>> {
        let conn = self.lock_conn()?;
        let mut stmt = conn
            .prepare("SELECT payload FROM applications ORDER BY updated_at DESC")
            .map_err(|e| AppError::Storage(format!("Failed to query applications: {e}")))?;

        let rows = stmt
            .query_map([], |row| row.get::<_, String>(0))
            .map_err(|e| AppError::Storage(format!("Failed to read applications: {e}")))?;

        let mut summaries = Vec::new();
        for row in rows {
            let stored = row.map_err(|e| AppError::Storage(format!("Row read error: {e}")))?;
            let decrypted = self.cipher.open(&stored)?;
            let record: ApplicationRecord = serde_json::from_str(&decrypted)
                .map_err(|e| AppError::Storage(format!("Failed to parse application record: {e}")))?;
            summaries.push(ApplicationSummary::from(&record));
        }

        Ok(summaries)
    }

    fn get_application(&self, id: &str) -> AppResult<Option<ApplicationRecord>> {
        let conn = self.lock_conn()?;
        let stored: Option<String> = conn
            .query_row(
                "SELECT payload FROM applications WHERE id = ?1",
                params![id],
                |row| row.get(0),
            )
            .optional()
            .map_err(|e| AppError::Storage(format!("Failed to load application: {e}")))?;

        match stored {
            Some(raw) => {
                let decrypted = self.cipher.open(&raw)?;
                let record = serde_json::from_str(&decrypted).map_err(|e| {
                    AppError::Storage(format!("Failed to parse application record: {e}"))
                })?;
                Ok(Some(record))
            }
            None => Ok(None),
        }
    }

    fn save_application(&self, record: &ApplicationRecord) -> AppResult<()> {
        let json = serde_json::to_string(record)
            .map_err(|e| AppError::Storage(format!("Failed to serialize application: {e}")))?;
        let sealed = self.cipher.seal(&json)?;

        let conn = self.lock_conn()?;
        conn.execute(
            r#"
            INSERT INTO applications (id, status, applied_date, updated_at, payload)
            VALUES (?1, ?2, ?3, ?4, ?5)
            ON CONFLICT(id) DO UPDATE SET
                status = excluded.status,
                applied_date = excluded.applied_date,
                updated_at = excluded.updated_at,
                payload = excluded.payload
            "#,
            params![
                record.id,
                record.status.as_str(),
                record.applied_date,
                record.updated_at,
                sealed
            ],
        )
        .map_err(|e| AppError::Storage(format!("Failed to save application: {e}")))?;

        set_owner_only_file_permissions(&self.db_path);
        Ok(())
    }

    fn delete_application(&self, id: &str) -> AppResult<bool> {
        let conn = self.lock_conn()?;
        let affected = conn
            .execute("DELETE FROM applications WHERE id = ?1", params![id])
            .map_err(|e| AppError::Storage(format!("Failed to delete application: {e}")))?;
        Ok(affected > 0)
    }

    fn list_general_cvs(&self) -> AppResult<Vec<GeneralCvRecord>> {
        let conn = self.lock_conn()?;
        let mut stmt = conn
            .prepare("SELECT payload FROM general_cvs ORDER BY is_primary DESC, updated_at DESC")
            .map_err(|e| AppError::Storage(format!("Failed to query general CVs: {e}")))?;

        let rows = stmt
            .query_map([], |row| row.get::<_, String>(0))
            .map_err(|e| AppError::Storage(format!("Failed to read general CVs: {e}")))?;

        let mut records = Vec::new();
        for row in rows {
            let stored = row.map_err(|e| AppError::Storage(format!("Row read error: {e}")))?;
            let decrypted = self.cipher.open(&stored)?;
            let record: GeneralCvRecord = serde_json::from_str(&decrypted)
                .map_err(|e| AppError::Storage(format!("Failed to parse general CV record: {e}")))?;
            records.push(record);
        }

        Ok(records)
    }

    fn get_general_cv(&self, id: &str) -> AppResult<Option<GeneralCvRecord>> {
        let conn = self.lock_conn()?;
        let stored: Option<String> = conn
            .query_row(
                "SELECT payload FROM general_cvs WHERE id = ?1",
                params![id],
                |row| row.get(0),
            )
            .optional()
            .map_err(|e| AppError::Storage(format!("Failed to load general CV: {e}")))?;

        match stored {
            Some(raw) => {
                let decrypted = self.cipher.open(&raw)?;
                let record = serde_json::from_str(&decrypted).map_err(|e| {
                    AppError::Storage(format!("Failed to parse general CV record: {e}"))
                })?;
                Ok(Some(record))
            }
            None => Ok(None),
        }
    }

    fn save_general_cv(&self, record: &GeneralCvRecord) -> AppResult<()> {
        let json = serde_json::to_string(record)
            .map_err(|e| AppError::Storage(format!("Failed to serialize general CV: {e}")))?;
        let sealed = self.cipher.seal(&json)?;

        let conn = self.lock_conn()?;
        conn.execute(
            r#"
            INSERT INTO general_cvs (id, language_code, is_primary, updated_at, payload)
            VALUES (?1, ?2, ?3, ?4, ?5)
            ON CONFLICT(id) DO UPDATE SET
                language_code = excluded.language_code,
                is_primary = excluded.is_primary,
                updated_at = excluded.updated_at,
                payload = excluded.payload
            "#,
            params![
                record.id,
                record.language_code,
                if record.is_primary { 1_i64 } else { 0_i64 },
                record.updated_at,
                sealed
            ],
        )
        .map_err(|e| AppError::Storage(format!("Failed to save general CV: {e}")))?;

        set_owner_only_file_permissions(&self.db_path);
        Ok(())
    }

    fn delete_general_cv(&self, id: &str) -> AppResult<bool> {
        let conn = self.lock_conn()?;
        let affected = conn
            .execute("DELETE FROM general_cvs WHERE id = ?1", params![id])
            .map_err(|e| AppError::Storage(format!("Failed to delete general CV: {e}")))?;
        Ok(affected > 0)
    }

    fn list_custom_templates(&self) -> AppResult<Vec<CustomCvTemplate>> {
        let conn = self.lock_conn()?;
        let mut stmt = conn
            .prepare("SELECT payload FROM custom_templates ORDER BY updated_at DESC")
            .map_err(|e| AppError::Storage(format!("Failed to query custom templates: {e}")))?;

        let rows = stmt
            .query_map([], |row| row.get::<_, String>(0))
            .map_err(|e| AppError::Storage(format!("Failed to read custom templates: {e}")))?;

        let mut templates = Vec::new();
        for row in rows {
            let stored = row.map_err(|e| AppError::Storage(format!("Row read error: {e}")))?;
            let decrypted = self.cipher.open(&stored)?;
            let template: CustomCvTemplate = serde_json::from_str(&decrypted).map_err(|e| {
                AppError::Storage(format!("Failed to parse custom template record: {e}"))
            })?;
            templates.push(template);
        }

        Ok(templates)
    }

    fn get_custom_template(&self, id: &str) -> AppResult<Option<CustomCvTemplate>> {
        let conn = self.lock_conn()?;
        let stored: Option<String> = conn
            .query_row(
                "SELECT payload FROM custom_templates WHERE id = ?1",
                params![id],
                |row| row.get(0),
            )
            .optional()
            .map_err(|e| AppError::Storage(format!("Failed to load custom template: {e}")))?;

        match stored {
            Some(raw) => {
                let decrypted = self.cipher.open(&raw)?;
                let template = serde_json::from_str(&decrypted).map_err(|e| {
                    AppError::Storage(format!("Failed to parse custom template record: {e}"))
                })?;
                Ok(Some(template))
            }
            None => Ok(None),
        }
    }

    fn save_custom_template(&self, template: &CustomCvTemplate) -> AppResult<()> {
        let json = serde_json::to_string(template)
            .map_err(|e| AppError::Storage(format!("Failed to serialize custom template: {e}")))?;
        let sealed = self.cipher.seal(&json)?;

        let conn = self.lock_conn()?;
        conn.execute(
            r#"
            INSERT INTO custom_templates (id, name, updated_at, payload)
            VALUES (?1, ?2, ?3, ?4)
            ON CONFLICT(id) DO UPDATE SET
                name = excluded.name,
                updated_at = excluded.updated_at,
                payload = excluded.payload
            "#,
            params![template.id, template.name, template.updated_at, sealed],
        )
        .map_err(|e| AppError::Storage(format!("Failed to save custom template: {e}")))?;

        set_owner_only_file_permissions(&self.db_path);
        Ok(())
    }

    fn delete_custom_template(&self, id: &str) -> AppResult<bool> {
        let conn = self.lock_conn()?;
        let affected = conn
            .execute("DELETE FROM custom_templates WHERE id = ?1", params![id])
            .map_err(|e| AppError::Storage(format!("Failed to delete custom template: {e}")))?;
        Ok(affected > 0)
    }

    fn get_settings(&self) -> AppResult<AppSettings> {
        let conn = self.lock_conn()?;
        let stored: Option<String> = conn
            .query_row(
                "SELECT payload FROM app_settings WHERE id = 1",
                [],
                |row| row.get(0),
            )
            .optional()
            .map_err(|e| AppError::Storage(format!("Failed to load settings: {e}")))?;

        match stored {
            Some(raw) => {
                let mut loaded: AppSettings = serde_json::from_str(&raw).map_err(|e| {
                    AppError::Storage(format!("Failed to parse saved settings: {e}"))
                })?;
                // Merge any newly added default provider configs gracefully.
                let defaults = AppSettings::default();
                for (k, v) in defaults.provider_configs {
                    loaded.provider_configs.entry(k).or_insert(v);
                }
                Ok(loaded)
            }
            None => Ok(AppSettings::default()),
        }
    }

    fn save_settings(&self, settings: &AppSettings) -> AppResult<()> {
        let json = serde_json::to_string(settings)
            .map_err(|e| AppError::Storage(format!("Failed to serialize settings: {e}")))?;
        let now = Utc::now().to_rfc3339();

        let conn = self.lock_conn()?;
        conn.execute(
            r#"
            INSERT INTO app_settings (id, payload, updated_at)
            VALUES (1, ?1, ?2)
            ON CONFLICT(id) DO UPDATE SET
                payload = excluded.payload,
                updated_at = excluded.updated_at
            "#,
            params![json, now],
        )
        .map_err(|e| AppError::Storage(format!("Failed to save settings: {e}")))?;

        Ok(())
    }

    fn is_encrypted_at_rest(&self) -> bool {
        self.cipher.is_encryption_active()
    }

    fn storage_location(&self) -> String {
        self.db_path.to_string_lossy().to_string()
    }
}

#[cfg(unix)]
fn set_owner_only_dir_permissions(path: &Path) {
    use std::os::unix::fs::PermissionsExt;
    let _ = fs::set_permissions(path, fs::Permissions::from_mode(0o700));
}

#[cfg(not(unix))]
fn set_owner_only_dir_permissions(_path: &Path) {}

#[cfg(unix)]
fn set_owner_only_file_permissions(path: &Path) {
    use std::os::unix::fs::PermissionsExt;
    if path.exists() {
        let _ = fs::set_permissions(path, fs::Permissions::from_mode(0o600));
    }
}

#[cfg(not(unix))]
fn set_owner_only_file_permissions(_path: &Path) {}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::application::ApplicationStatus;
    use crate::domain::cv::{CvDocument, GroundingReport, DEFAULT_LAYOUT_ID};
    use crate::domain::job::JobPosting;
    use crate::domain::profile::ContactInfo;
    use crate::security::secrets::InMemorySecretStore;
    use tempfile::tempdir;

    #[test]
    fn persists_encrypted_profile_and_applications_in_sqlite() {
        let dir = tempdir().unwrap();
        let db_path = dir.path().join("paperpuff.db");
        let secret_store: Arc<dyn SecretStore> = Arc::new(InMemorySecretStore::new());

        let repo = SqliteRepository::open(db_path.clone(), &secret_store).unwrap();
        assert!(repo.is_encrypted_at_rest());

        let profile = UserProfile {
            contact: ContactInfo {
                full_name: "Grace Hopper".into(),
                email: "grace@example.com".into(),
                ..Default::default()
            },
            ..Default::default()
        };
        repo.save_profile(&profile).unwrap();

        let loaded_profile = repo.get_profile().unwrap();
        assert_eq!(loaded_profile.contact.full_name, "Grace Hopper");

        // Verify raw SQLite bytes do not expose plaintext profile name.
        let raw_db = fs::read(&db_path).unwrap();
        assert!(
            !raw_db.windows(b"Grace Hopper".len()).any(|w| w == b"Grace Hopper"),
            "Encrypted SQLite database should not contain plaintext PII"
        );

        let app = ApplicationRecord {
            id: "app-1".into(),
            job: JobPosting {
                url: "https://example.com/jobs/1".into(),
                title: "Principal Compiler Engineer".into(),
                company: "NavTech".into(),
                location: "Remote".into(),
                employment_type: "Full-time".into(),
                description: "Build compilers.".into(),
                requirements: vec!["Rust".into()],
                responsibilities: vec!["Design compiler passes".into()],
                required_skills: vec![],
                fetched_at: "2026-12-05T00:00:00Z".into(),
            },
            tailored_cv: CvDocument::default(),
            layout_id: DEFAULT_LAYOUT_ID.into(),
            grounding_report: GroundingReport::default(),
            status: ApplicationStatus::Applied,
            applied_date: "2026-12-05".into(),
            notes: "Submitted via referral".into(),
            provider_used: "local-extractive".into(),
            created_at: "2026-12-05T00:00:00Z".into(),
            updated_at: "2026-12-05T00:00:00Z".into(),
        };

        repo.save_application(&app).unwrap();
        let list = repo.list_applications().unwrap();
        assert_eq!(list.len(), 1);
        assert_eq!(list[0].company, "NavTech");
        assert_eq!(list[0].status, ApplicationStatus::Applied);

        assert!(repo.delete_application("app-1").unwrap());
        assert!(repo.get_application("app-1").unwrap().is_none());

        let gen = GeneralCvRecord {
            id: "gen-pt".into(),
            language_code: "pt".into(),
            language_name: "Português".into(),
            is_primary: true,
            document: CvDocument {
                target_role: "Engenheira de Sistemas".into(),
                language: Some("pt".into()),
                ..Default::default()
            },
            layout_id: DEFAULT_LAYOUT_ID.into(),
            page_size: crate::domain::settings::PageSize::A4,
            content_customized: false,
            profile_updated_at: None,
            created_at: "2026-12-13T10:00:00Z".into(),
            updated_at: "2026-12-13T10:00:00Z".into(),
        };
        repo.save_general_cv(&gen).unwrap();
        let general_list = repo.list_general_cvs().unwrap();
        assert_eq!(general_list.len(), 1);
        assert_eq!(general_list[0].language_name, "Português");
        assert_eq!(general_list[0].document.target_role, "Engenheira de Sistemas");

        let raw_db_after = fs::read(&db_path).unwrap();
        assert!(
            !raw_db_after
                .windows("Engenheira de Sistemas".len())
                .any(|w| w == b"Engenheira de Sistemas"),
            "Encrypted SQLite database should not contain plaintext General CV content"
        );
        assert!(repo.delete_general_cv("gen-pt").unwrap());
        assert!(repo.get_general_cv("gen-pt").unwrap().is_none());

        let profile_pt = ProfileRecord {
            id: "prof-pt".into(),
            language_code: "pt".into(),
            language_name: "Português".into(),
            is_primary: true,
            profile: UserProfile {
                contact: ContactInfo {
                    full_name: "Grace Hopper".into(),
                    headline: "Engenheira de Compiladores".into(),
                    ..Default::default()
                },
                ..Default::default()
            },
            created_at: "2026-12-13T10:00:00Z".into(),
            updated_at: "2026-12-13T10:00:00Z".into(),
        };
        repo.save_profile_record(&profile_pt).unwrap();
        let loaded_pt = repo.get_profile_by_language("pt").unwrap().unwrap();
        assert_eq!(loaded_pt.profile.contact.headline, "Engenheira de Compiladores");
        assert_eq!(repo.list_profiles().unwrap().len(), 1);

        let raw_db_profiles = fs::read(&db_path).unwrap();
        assert!(
            !raw_db_profiles
                .windows("Engenheira de Compiladores".len())
                .any(|w| w == b"Engenheira de Compiladores"),
            "Encrypted SQLite database should not contain plaintext language profile content"
        );
        assert!(repo.delete_profile_record("prof-pt").unwrap());
        assert!(repo.get_profile_record("prof-pt").unwrap().is_none());
    }
}
