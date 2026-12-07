CREATE TABLE IF NOT EXISTS page_metadata_attempts (
  url TEXT PRIMARY KEY,
  retry_at INTEGER NOT NULL
);
