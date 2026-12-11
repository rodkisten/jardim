CREATE TABLE IF NOT EXISTS ambient_variants (
  asset_id TEXT NOT NULL,
  seed INTEGER NOT NULL CHECK(seed BETWEEN 0 AND 7),
  state TEXT NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  retry_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(asset_id, seed)
);
CREATE INDEX IF NOT EXISTS ambient_variants_due ON ambient_variants(state, retry_at);
