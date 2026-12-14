CREATE TABLE IF NOT EXISTS studio_recordings (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  payload TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS studio_recordings_created ON studio_recordings(created_at DESC);
