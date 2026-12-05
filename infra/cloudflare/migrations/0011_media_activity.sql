-- Expand capture providers while preserving existing records and receipts.
CREATE TABLE activity_records_next (
  id TEXT PRIMARY KEY,
  device_id TEXT NOT NULL,
  source TEXT NOT NULL CHECK(source IN ('google_my_activity','youtube_history','imdb','netflix')),
  product TEXT NOT NULL,
  detail TEXT NOT NULL,
  observed_at TEXT NOT NULL,
  received_at TEXT NOT NULL,
  url TEXT NOT NULL
);
INSERT INTO activity_records_next SELECT * FROM activity_records;
DROP TABLE activity_records;
ALTER TABLE activity_records_next RENAME TO activity_records;
CREATE INDEX activity_records_time ON activity_records(observed_at DESC,id);
CREATE INDEX activity_records_source_time ON activity_records(source,observed_at DESC);
CREATE INDEX activity_records_product_time ON activity_records(product,observed_at DESC);
CREATE INDEX activity_records_identity_lookup ON activity_records(source,product,detail,observed_at,url);

CREATE TABLE capture_ingest_log_next (
  id TEXT PRIMARY KEY,
  device_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  activity_id TEXT NOT NULL,
  source TEXT NOT NULL CHECK(source IN ('google_my_activity','youtube_history','imdb','netflix')),
  status TEXT NOT NULL CHECK(status IN ('accepted','duplicate')),
  received_at TEXT NOT NULL
);
INSERT INTO capture_ingest_log_next SELECT * FROM capture_ingest_log;
DROP TABLE capture_ingest_log;
ALTER TABLE capture_ingest_log_next RENAME TO capture_ingest_log;
CREATE INDEX capture_ingest_log_recent ON capture_ingest_log(received_at DESC,id);
