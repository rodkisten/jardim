CREATE TABLE IF NOT EXISTS media_enrichment (
  url TEXT PRIMARY KEY,
  state TEXT NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  retry_at INTEGER NOT NULL DEFAULT 0,
  payload TEXT
);
CREATE INDEX IF NOT EXISTS media_enrichment_due ON media_enrichment(state,retry_at);
