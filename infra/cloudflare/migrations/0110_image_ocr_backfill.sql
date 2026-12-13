-- Durable cursor for incremental, non-destructive OCR discovery.
CREATE TABLE IF NOT EXISTS image_ocr_backfill (
  id INTEGER PRIMARY KEY CHECK(id=1),
  cursor TEXT,
  next_scan_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO image_ocr_backfill(id) VALUES(1);

