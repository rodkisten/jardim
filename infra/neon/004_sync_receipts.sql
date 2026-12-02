-- Apply before deploying the API that accepts mutation IDs.
BEGIN;
CREATE TABLE IF NOT EXISTS jardim.sync_receipts (
 owner_id text NOT NULL,
 mutation_id uuid NOT NULL,
 request jsonb NOT NULL,
 result jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(owner_id,mutation_id)
);
ALTER TABLE jardim.sync_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE jardim.sync_receipts FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS receipt_owner ON jardim.sync_receipts;
CREATE POLICY receipt_owner ON jardim.sync_receipts USING (owner_id=current_setting('jardim.owner_id',true)) WITH CHECK (owner_id=current_setting('jardim.owner_id',true));
REVOKE ALL ON jardim.sync_receipts FROM PUBLIC;
GRANT SELECT,INSERT ON jardim.sync_receipts TO jardim_sync_runtime;
CREATE OR REPLACE FUNCTION jardim.sync_write_once(p_mutation uuid,p_collection text,p_id text,p_expected bigint,p_payload jsonb,p_deleted boolean)
RETURNS SETOF jardim.sync_records LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,jardim AS $$
DECLARE
 v_owner text := current_setting('jardim.owner_id',true);
 v_request jsonb := jsonb_build_array(p_collection,p_id,p_expected,p_payload,p_deleted);
 v_receipt jardim.sync_receipts%ROWTYPE;
 v_record jardim.sync_records%ROWTYPE;
BEGIN
 IF v_owner IS NULL OR v_owner='' THEN RAISE EXCEPTION 'missing owner context'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(v_owner || ':' || p_mutation::text,0));
 SELECT * INTO v_receipt FROM jardim.sync_receipts WHERE owner_id=v_owner AND mutation_id=p_mutation;
 IF FOUND THEN
   IF v_receipt.request IS DISTINCT FROM v_request THEN RETURN; END IF;
   RETURN QUERY SELECT * FROM jsonb_populate_record(NULL::jardim.sync_records,v_receipt.result);
   RETURN;
 END IF;
 SELECT * INTO v_record FROM jardim.sync_write(p_collection,p_id,p_expected,p_payload,p_deleted);
 IF NOT FOUND THEN RETURN; END IF;
 INSERT INTO jardim.sync_receipts(owner_id,mutation_id,request,result) VALUES(v_owner,p_mutation,v_request,to_jsonb(v_record));
 RETURN NEXT v_record;
END $$;
REVOKE ALL ON FUNCTION jardim.sync_write_once(uuid,text,text,bigint,jsonb,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION jardim.sync_write_once(uuid,text,text,bigint,jsonb,boolean) TO jardim_sync_runtime;
COMMIT;
