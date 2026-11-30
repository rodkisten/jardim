CREATE SCHEMA IF NOT EXISTS jardim;
CREATE TABLE IF NOT EXISTS jardim.sync_records (
 owner_id text NOT NULL,
 collection text NOT NULL CHECK (collection IN ('astro_profiles','oracle_prompts','oracle_history','music_listening','music_checkpoints')),
 record_id text NOT NULL,
 payload jsonb,
 revision bigint NOT NULL DEFAULT 1 CHECK (revision > 0),
 deleted boolean NOT NULL DEFAULT false,
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(owner_id,collection,record_id),
 CHECK (deleted OR payload IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS sync_records_updated_idx ON jardim.sync_records(owner_id,collection,updated_at,record_id);
ALTER TABLE jardim.sync_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE jardim.sync_records FORCE ROW LEVEL SECURITY;
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='jardim' AND tablename='sync_records' AND policyname='sync_owner') THEN
 CREATE POLICY sync_owner ON jardim.sync_records USING (owner_id = current_setting('jardim.owner_id',true)) WITH CHECK (owner_id = current_setting('jardim.owner_id',true));
 END IF;
END $$;
