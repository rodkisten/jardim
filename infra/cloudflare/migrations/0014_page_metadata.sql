CREATE TABLE IF NOT EXISTS page_metadata (
  url TEXT PRIMARY KEY,
  payload TEXT NOT NULL CHECK(json_valid(payload)),
  resolved_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS page_metadata_expiry ON page_metadata(expires_at);
