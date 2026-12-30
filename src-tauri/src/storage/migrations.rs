use rusqlite::Connection;

use crate::error::{AppError, AppResult};

/// Initializes and migrates the local SQLite database schema.
pub fn run_migrations(conn: &Connection) -> AppResult<()> {
    conn.execute_batch(
        r#"
        PRAGMA journal_mode = WAL;
        PRAGMA foreign_keys = ON;

        CREATE TABLE IF NOT EXISTS schema_migrations (
            version INTEGER PRIMARY KEY,
            applied_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS user_profile (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            payload TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS applications (
            id TEXT PRIMARY KEY,
            status TEXT NOT NULL,
            applied_date TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            payload TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_applications_updated_at
            ON applications (updated_at DESC);

        CREATE INDEX IF NOT EXISTS idx_applications_status
            ON applications (status);

        CREATE TABLE IF NOT EXISTS app_settings (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            payload TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS custom_templates (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            payload TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_custom_templates_updated_at
            ON custom_templates (updated_at DESC);

        CREATE TABLE IF NOT EXISTS user_profiles (
            id TEXT PRIMARY KEY,
            language_code TEXT NOT NULL UNIQUE,
            is_primary INTEGER NOT NULL DEFAULT 0,
            updated_at TEXT NOT NULL,
            payload TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_user_profiles_updated_at
            ON user_profiles (is_primary DESC, updated_at DESC);

        CREATE TABLE IF NOT EXISTS general_cvs (
            id TEXT PRIMARY KEY,
            language_code TEXT NOT NULL,
            is_primary INTEGER NOT NULL DEFAULT 0,
            updated_at TEXT NOT NULL,
            payload TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_general_cvs_updated_at
            ON general_cvs (is_primary DESC, updated_at DESC);
        "#,
    )
    .map_err(|e| AppError::Storage(format!("Database migration failed: {e}")))?;

    Ok(())
}
