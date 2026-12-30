use crate::domain::application::{ApplicationRecord, ApplicationSummary};
use crate::domain::cv::GeneralCvRecord;
use crate::domain::profile::{ProfileRecord, UserProfile};
use crate::domain::settings::AppSettings;
use crate::domain::template::CustomCvTemplate;
use crate::error::AppResult;

/// Persistence boundary separating domain services from the underlying SQLite engine.
pub trait StorageRepository: Send + Sync {
    fn get_profile(&self) -> AppResult<UserProfile>;
    fn save_profile(&self, profile: &UserProfile) -> AppResult<()>;

    fn list_profiles(&self) -> AppResult<Vec<ProfileRecord>>;
    fn get_profile_record(&self, id: &str) -> AppResult<Option<ProfileRecord>>;
    fn get_profile_by_language(&self, language_code: &str) -> AppResult<Option<ProfileRecord>>;
    fn save_profile_record(&self, record: &ProfileRecord) -> AppResult<()>;
    fn delete_profile_record(&self, id: &str) -> AppResult<bool>;

    fn list_applications(&self) -> AppResult<Vec<ApplicationSummary>>;
    fn get_application(&self, id: &str) -> AppResult<Option<ApplicationRecord>>;
    fn save_application(&self, record: &ApplicationRecord) -> AppResult<()>;
    fn delete_application(&self, id: &str) -> AppResult<bool>;

    fn list_general_cvs(&self) -> AppResult<Vec<GeneralCvRecord>>;
    fn get_general_cv(&self, id: &str) -> AppResult<Option<GeneralCvRecord>>;
    fn save_general_cv(&self, record: &GeneralCvRecord) -> AppResult<()>;
    fn delete_general_cv(&self, id: &str) -> AppResult<bool>;

    fn list_custom_templates(&self) -> AppResult<Vec<CustomCvTemplate>>;
    fn get_custom_template(&self, id: &str) -> AppResult<Option<CustomCvTemplate>>;
    fn save_custom_template(&self, template: &CustomCvTemplate) -> AppResult<()>;
    fn delete_custom_template(&self, id: &str) -> AppResult<bool>;

    fn get_settings(&self) -> AppResult<AppSettings>;
    fn save_settings(&self, settings: &AppSettings) -> AppResult<()>;

    fn is_encrypted_at_rest(&self) -> bool;
    fn storage_location(&self) -> String;
}
