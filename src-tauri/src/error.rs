use serde::Serialize;
use thiserror::Error;

/// Unified application error type mapped cleanly to structured frontend responses.
#[derive(Debug, Error)]
pub enum AppError {
    #[error("Validation error: {0}")]
    Validation(String),

    #[error("Not found: {0}")]
    NotFound(String),

    #[error("Storage error: {0}")]
    Storage(String),

    #[error("Security / credential store error: {0}")]
    Security(String),

    #[error("Network / scraping error: {0}")]
    Scraper(String),

    #[error("AI provider error: {0}")]
    AiProvider(String),

    #[error("PDF export error: {0}")]
    Pdf(String),

    #[error("Update error: {0}")]
    Updater(String),

    #[error("Internal error: {0}")]
    Internal(String),
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ErrorPayload {
    pub code: &'static str,
    pub message: String,
}

impl AppError {
    pub fn code(&self) -> &'static str {
        match self {
            AppError::Validation(_) => "VALIDATION_ERROR",
            AppError::NotFound(_) => "NOT_FOUND",
            AppError::Storage(_) => "STORAGE_ERROR",
            AppError::Security(_) => "SECURITY_ERROR",
            AppError::Scraper(_) => "SCRAPER_ERROR",
            AppError::AiProvider(_) => "AI_PROVIDER_ERROR",
            AppError::Pdf(_) => "PDF_ERROR",
            AppError::Updater(_) => "UPDATER_ERROR",
            AppError::Internal(_) => "INTERNAL_ERROR",
        }
    }

    pub fn to_payload(&self) -> ErrorPayload {
        ErrorPayload {
            code: self.code(),
            message: self.to_string(),
        }
    }
}

impl Serialize for AppError {
    fn serialize<S>(&self, serializer: S) -> Result<S::Ok, S::Error>
    where
        S: serde::Serializer,
    {
        self.to_payload().serialize(serializer)
    }
}

pub type AppResult<T> = Result<T, AppError>;
