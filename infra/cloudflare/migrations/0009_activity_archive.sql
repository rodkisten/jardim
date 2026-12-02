-- Google/My Activity is a private activity archive, not the personal diary timeline.
CREATE TABLE IF NOT EXISTS activity_records (
  id TEXT PRIMARY KEY,
  device_id TEXT NOT NULL,
  source TEXT NOT NULL CHECK(source IN ('google_my_activity', 'youtube_history')),
  product TEXT NOT NULL,
  detail TEXT NOT NULL,
  observed_at TEXT NOT NULL,
  received_at TEXT NOT NULL,
  url TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS activity_records_time ON activity_records(observed_at DESC,id);
CREATE INDEX IF NOT EXISTS activity_records_source_time ON activity_records(source,observed_at DESC);
CREATE INDEX IF NOT EXISTS activity_records_product_time ON activity_records(product,observed_at DESC);
