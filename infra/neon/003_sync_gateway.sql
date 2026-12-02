CREATE OR REPLACE FUNCTION jardim.sync_write(p_collection text,p_id text,p_expected bigint,p_payload jsonb,p_deleted boolean)
RETURNS SETOF jardim.sync_records LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog,jardim AS $$
DECLARE v_owner text := current_setting('jardim.owner_id',true);
BEGIN
 IF v_owner IS NULL OR v_owner = '' THEN RAISE EXCEPTION 'missing owner context'; END IF;
 IF p_expected = 0 THEN
 RETURN QUERY INSERT INTO jardim.sync_records(owner_id,collection,record_id,payload,deleted)
 VALUES(v_owner,p_collection,p_id,p_payload,p_deleted) ON CONFLICT DO NOTHING RETURNING *;
 ELSE
 RETURN QUERY UPDATE jardim.sync_records SET payload=p_payload,deleted=p_deleted,revision=revision+1,updated_at=clock_timestamp()
 WHERE owner_id=v_owner AND collection=p_collection AND record_id=p_id AND revision=p_expected RETURNING *;
 END IF;
END $$;
REVOKE ALL ON FUNCTION jardim.sync_write(text,text,bigint,jsonb,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION jardim.sync_write(text,text,bigint,jsonb,boolean) TO jardim_sync_runtime;
