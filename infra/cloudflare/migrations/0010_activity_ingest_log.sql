-- Append-only ingestion receipts for private diagnostics, without credentials or payload bodies.
CREATE TABLE IF NOT EXISTS capture_ingest_log (
  id TEXT PRIMARY KEY,
  device_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  activity_id TEXT NOT NULL,
  source TEXT NOT NULL CHECK(source IN ('google_my_activity','youtube_history')),
  status TEXT NOT NULL CHECK(status IN ('accepted','duplicate')),
  received_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS capture_ingest_log_recent ON capture_ingest_log(received_at DESC,id);
CREATE INDEX IF NOT EXISTS activity_records_identity_lookup ON activity_records(source,product,detail,observed_at,url);
