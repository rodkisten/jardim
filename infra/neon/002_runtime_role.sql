DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='jardim_sync_runtime') THEN
 CREATE ROLE jardim_sync_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
 END IF;
END $$;
GRANT CONNECT ON DATABASE jardim_insights TO jardim_sync_runtime;
GRANT USAGE ON SCHEMA jardim TO jardim_sync_runtime;
GRANT SELECT, INSERT, UPDATE ON jardim.sync_records TO jardim_sync_runtime;
