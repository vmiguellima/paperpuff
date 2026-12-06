use crate::domain::application::{ApplicationRecord, ApplicationSummary};
use crate::domain::profile::UserProfile;
use crate::domain::settings::AppSettings;
use crate::error::AppResult;

/// Persistence boundary separating domain services from the underlying SQLite engine.
pub trait StorageRepository: Send + Sync {
    fn get_profile(&self) -> AppResult<UserProfile>;
    fn save_profile(&self, profile: &UserProfile) -> AppResult<()>;

    fn list_applications(&self) -> AppResult<Vec<ApplicationSummary>>;
    fn get_application(&self, id: &str) -> AppResult<Option<ApplicationRecord>>;
    fn save_application(&self, record: &ApplicationRecord) -> AppResult<()>;
    fn delete_application(&self, id: &str) -> AppResult<bool>;

    fn get_settings(&self) -> AppResult<AppSettings>;
    fn save_settings(&self, settings: &AppSettings) -> AppResult<()>;

    fn is_encrypted_at_rest(&self) -> bool;
    fn storage_location(&self) -> String;
}
