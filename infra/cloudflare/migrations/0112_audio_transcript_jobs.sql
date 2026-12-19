-- Durable, bounded transcription jobs. Existing transcripts remain untouched.
CREATE TABLE IF NOT EXISTS audio_transcript_jobs (
  media_id TEXT PRIMARY KEY,
  sha256 TEXT NOT NULL CHECK(length(sha256)=64),
  state TEXT NOT NULL DEFAULT 'pending'
    CHECK(state IN ('pending','running','complete','failed')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts>=0),
  retry_at INTEGER NOT NULL DEFAULT 0,
  lease_token TEXT,
  lease_until INTEGER,
  error TEXT,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS audio_transcript_jobs_due
  ON audio_transcript_jobs(state,retry_at,lease_until,updated_at);
CREATE TABLE IF NOT EXISTS audio_transcript_backfill (
  id INTEGER PRIMARY KEY CHECK(id=1),
  cursor TEXT,
  next_scan_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO audio_transcript_backfill(id) VALUES(1);
