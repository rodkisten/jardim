-- Optional enriched metadata for existing and new activity records.
ALTER TABLE activity_records ADD COLUMN media_metadata TEXT CHECK(media_metadata IS NULL OR json_valid(media_metadata));
