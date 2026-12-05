-- Expand the collection allowlist atomically, preserving all records, grants and RLS.
ALTER TABLE jardim.sync_records
  DROP CONSTRAINT sync_records_collection_check,
  ADD CONSTRAINT sync_records_collection_check CHECK (collection IN ('astro_profiles','oracle_prompts','oracle_history','music_listening','music_checkpoints','composer_drafts','garden_interactions'));
