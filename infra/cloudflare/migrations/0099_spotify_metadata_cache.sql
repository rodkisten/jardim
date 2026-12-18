CREATE TABLE IF NOT EXISTS spotify_metadata_cache (
  cache_key TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  fetched_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS spotify_metadata_cache_expiry
  ON spotify_metadata_cache(expires_at);
