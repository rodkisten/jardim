CREATE INDEX IF NOT EXISTS cultural_plays_track_sequence
ON cultural_plays(provider, json_extract(payload,'$.uri'), sequence);
