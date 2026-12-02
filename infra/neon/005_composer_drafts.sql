-- Expand the collection allowlist without removing existing records or changing RLS.
BEGIN;
ALTER TABLE jardim.sync_records DROP CONSTRAINT sync_records_collection_check;
ALTER TABLE jardim.sync_records ADD CONSTRAINT sync_records_collection_check CHECK (collection IN ('astro_profiles','oracle_prompts','oracle_history','music_listening','music_checkpoints','composer_drafts'));
COMMIT;
