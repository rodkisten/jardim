-- Persistent OCR results and resumable jobs.
CREATE TABLE IF NOT EXISTS image_ocr_results (
  id TEXT PRIMARY KEY,
  sha256 TEXT NOT NULL CHECK(length(sha256) = 64),
  profile TEXT NOT NULL,
  engine TEXT NOT NULL,
  raw_text TEXT NOT NULL,
  normalized_text TEXT NOT NULL,
  payload TEXT NOT NULL CHECK(json_valid(payload)),
  created_at INTEGER NOT NULL,
  UNIQUE(sha256, profile, id)
);
CREATE TABLE IF NOT EXISTS image_ocr_jobs (
  sha256 TEXT NOT NULL CHECK(length(sha256) = 64),
  profile TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','running','complete','failed')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts >= 0),
  retry_at INTEGER NOT NULL DEFAULT 0,
  lease_token TEXT,
  lease_until INTEGER,
  result_id TEXT,
  error TEXT,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY(sha256, profile),
  FOREIGN KEY(sha256, profile, result_id) REFERENCES image_ocr_results(sha256, profile, id)
);
CREATE INDEX IF NOT EXISTS image_ocr_jobs_due ON image_ocr_jobs(state, retry_at, lease_until);
CREATE TABLE IF NOT EXISTS image_ocr_refs (
  media_id TEXT NOT NULL,
  sha256 TEXT NOT NULL,
  profile TEXT NOT NULL,
  PRIMARY KEY(media_id, profile),
  FOREIGN KEY(sha256, profile) REFERENCES image_ocr_jobs(sha256, profile)
);
CREATE INDEX IF NOT EXISTS image_ocr_refs_content ON image_ocr_refs(sha256, profile);
CREATE VIRTUAL TABLE IF NOT EXISTS image_ocr_search USING fts5(
  result_id UNINDEXED, normalized_text, tokenize='unicode61 remove_diacritics 2'
);
CREATE TRIGGER IF NOT EXISTS image_ocr_search_insert AFTER INSERT ON image_ocr_results BEGIN
  INSERT INTO image_ocr_search(result_id, normalized_text) VALUES(new.id, new.normalized_text);
END;
CREATE TRIGGER IF NOT EXISTS image_ocr_search_delete AFTER DELETE ON image_ocr_results BEGIN
  DELETE FROM image_ocr_search WHERE result_id=old.id;
END;
