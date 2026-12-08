CREATE TABLE IF NOT EXISTS cultural_plays (sequence INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, provider TEXT NOT NULL CHECK(provider IN ('spotify','netflix')), observed_at TEXT NOT NULL, payload TEXT NOT NULL CHECK(json_valid(payload)));
CREATE INDEX IF NOT EXISTS cultural_plays_time ON cultural_plays(observed_at DESC,id);
