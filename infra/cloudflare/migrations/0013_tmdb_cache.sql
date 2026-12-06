CREATE TABLE IF NOT EXISTS tmdb_cache (
  imdb_id TEXT PRIMARY KEY,
  payload TEXT NOT NULL CHECK(json_valid(payload)),
  expires_at INTEGER NOT NULL
);
