-- Additive Google Maps import. Coordinates never become life_entries.
CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA public;
CREATE TABLE IF NOT EXISTS jardim.life_ingest_sources (
  owner_id text NOT NULL, fingerprint text NOT NULL CHECK (fingerprint ~ '^[a-f0-9]{64}$'),
  parser_version integer NOT NULL DEFAULT 1 CHECK (parser_version = 1),
  cursor bigint NOT NULL DEFAULT 0 CHECK(cursor >= 0),
  valid bigint NOT NULL DEFAULT 0, duplicates bigint NOT NULL DEFAULT 0,
  invalid bigint NOT NULL DEFAULT 0, complete boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(owner_id,fingerprint)
);
CREATE TABLE IF NOT EXISTS jardim.life_geo_observations (
  owner_id text NOT NULL, id text NOT NULL,
  occurred_at timestamptz NOT NULL, ended_at timestamptz,
  location public.geography(Point,4326) NOT NULL,
  payload jsonb NOT NULL, PRIMARY KEY(owner_id,id)
);
CREATE INDEX IF NOT EXISTS life_geo_time_idx ON jardim.life_geo_observations(owner_id,occurred_at,id);
CREATE INDEX IF NOT EXISTS life_geo_position_idx ON jardim.life_geo_observations USING gist(location);
CREATE TABLE IF NOT EXISTS jardim.life_geo_evidence (
  owner_id text NOT NULL, fingerprint text NOT NULL, observation_id text NOT NULL,
  original_id text, PRIMARY KEY(owner_id,fingerprint,observation_id),
  FOREIGN KEY(owner_id,fingerprint) REFERENCES jardim.life_ingest_sources(owner_id,fingerprint) ON DELETE CASCADE,
  FOREIGN KEY(owner_id,observation_id) REFERENCES jardim.life_geo_observations(owner_id,id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS jardim.life_ingest_receipts (
  owner_id text NOT NULL, fingerprint text NOT NULL, start_cursor bigint NOT NULL,
  digest text NOT NULL, checkpoint jsonb NOT NULL, PRIMARY KEY(owner_id,fingerprint,start_cursor),
  FOREIGN KEY(owner_id,fingerprint) REFERENCES jardim.life_ingest_sources(owner_id,fingerprint) ON DELETE CASCADE
);
DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['life_ingest_sources','life_geo_observations','life_geo_evidence','life_ingest_receipts'] LOOP
  EXECUTE format('ALTER TABLE jardim.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('ALTER TABLE jardim.%I FORCE ROW LEVEL SECURITY',t);
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='jardim' AND tablename=t AND policyname='geo_owner') THEN
   EXECUTE format('CREATE POLICY geo_owner ON jardim.%I USING (owner_id=current_setting(''jardim.owner_id'',true)) WITH CHECK (owner_id=current_setting(''jardim.owner_id'',true))',t);
  END IF;
 END LOOP;
END $$;
GRANT SELECT,INSERT,UPDATE ON jardim.life_ingest_sources TO jardim_sync_runtime;
GRANT SELECT,INSERT ON jardim.life_geo_observations,jardim.life_geo_evidence,jardim.life_ingest_receipts TO jardim_sync_runtime;
CREATE OR REPLACE FUNCTION jardim.life_ingest_batch(p_fingerprint text,p_start bigint,p_items jsonb,p_complete boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,jardim,public AS $$
DECLARE
 v_owner text := current_setting('jardim.owner_id',true);
 v_source jardim.life_ingest_sources%ROWTYPE;
 v_receipt jardim.life_ingest_receipts%ROWTYPE;
 v_digest text; v_item jsonb; v_id text; v_inserted integer;
 v_valid bigint := 0; v_invalid bigint := 0; v_dup bigint := 0;
 v_checkpoint jsonb;
BEGIN
 IF v_owner IS NULL OR v_owner='' OR p_fingerprint !~ '^[a-f0-9]{64}$' OR p_start<0 OR jsonb_typeof(p_items)<>'array' OR jsonb_array_length(p_items)>250 OR (jsonb_array_length(p_items)=0 AND NOT p_complete) THEN
  RAISE EXCEPTION 'invalid ingest batch';
 END IF;
 PERFORM pg_advisory_xact_lock(hashtext('jardim-life-geo'),hashtext(v_owner));
 v_digest := encode(sha256(convert_to(jsonb_build_array(p_items,p_complete)::text,'UTF8')),'hex');
 INSERT INTO jardim.life_ingest_sources(owner_id,fingerprint) VALUES(v_owner,p_fingerprint) ON CONFLICT DO NOTHING;
 SELECT * INTO v_source FROM jardim.life_ingest_sources WHERE owner_id=v_owner AND fingerprint=p_fingerprint FOR UPDATE;
 SELECT * INTO v_receipt FROM jardim.life_ingest_receipts WHERE owner_id=v_owner AND fingerprint=p_fingerprint AND start_cursor=p_start;
 IF FOUND THEN
  IF v_receipt.digest<>v_digest THEN RETURN NULL; END IF;
  RETURN v_receipt.checkpoint;
 END IF;
 IF v_source.cursor<>p_start OR v_source.complete THEN RETURN NULL; END IF;
 FOR v_item IN SELECT value FROM jsonb_array_elements(p_items) LOOP
  IF v_item='null'::jsonb THEN v_invalid:=v_invalid+1; CONTINUE; END IF;
  IF jsonb_typeof(v_item)<>'object' OR NOT (v_item ?& ARRAY['kind','lat','lon','at','provenance']) OR
    (v_item->>'lat')::double precision NOT BETWEEN -90 AND 90 OR (v_item->>'lon')::double precision NOT BETWEEN -180 AND 180 OR
    v_item->>'kind' NOT IN ('point','visit','movement') OR v_item->>'provenance' NOT IN ('observed','provider_inferred','interpolated','corroborated','unknown') THEN
   RAISE EXCEPTION 'invalid geo observation';
  END IF;
  v_id:=encode(sha256(convert_to((v_item-'originalId'-'offset')::text,'UTF8')),'hex');
  INSERT INTO jardim.life_geo_observations(owner_id,id,occurred_at,ended_at,location,payload)
    VALUES(v_owner,v_id,(v_item->>'at')::timestamptz,(v_item->>'end')::timestamptz,
      public.ST_SetSRID(public.ST_MakePoint((v_item->>'lon')::double precision,(v_item->>'lat')::double precision),4326)::public.geography,v_item)
    ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_inserted=ROW_COUNT;
  v_valid:=v_valid+1;
  IF v_inserted=0 THEN v_dup:=v_dup+1; END IF;
  INSERT INTO jardim.life_geo_evidence(owner_id,fingerprint,observation_id,original_id)
    VALUES(v_owner,p_fingerprint,v_id,v_item->>'originalId') ON CONFLICT DO NOTHING;
 END LOOP;
 UPDATE jardim.life_ingest_sources SET cursor=cursor+jsonb_array_length(p_items),valid=valid+v_valid,
  duplicates=duplicates+v_dup,invalid=invalid+v_invalid,complete=p_complete,updated_at=now()
  WHERE owner_id=v_owner AND fingerprint=p_fingerprint RETURNING * INTO v_source;
 v_checkpoint:=jsonb_build_object('fingerprint',p_fingerprint,'cursor',v_source.cursor,'valid',v_source.valid,'duplicates',v_source.duplicates,'invalid',v_source.invalid,'complete',v_source.complete);
 INSERT INTO jardim.life_ingest_receipts(owner_id,fingerprint,start_cursor,digest,checkpoint)
 VALUES(v_owner,p_fingerprint,p_start,v_digest,v_checkpoint);
 RETURN v_checkpoint;
END $$;
REVOKE ALL ON FUNCTION jardim.life_ingest_batch(text,bigint,jsonb,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION jardim.life_ingest_batch(text,bigint,jsonb,boolean) TO jardim_sync_runtime;

GRANT DELETE ON jardim.life_ingest_sources,jardim.life_geo_observations TO jardim_sync_runtime;
CREATE OR REPLACE FUNCTION jardim.life_ingest_delete(p_fingerprint text,p_expected bigint)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,jardim AS $$
DECLARE own text:=current_setting('jardim.owner_id',true); cur bigint;
BEGIN
 IF own IS NULL OR own='' THEN RAISE EXCEPTION 'missing owner'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('jardim-life-geo'),hashtext(own));
 SELECT cursor INTO cur FROM jardim.life_ingest_sources WHERE owner_id=own AND fingerprint=p_fingerprint FOR UPDATE;
 IF NOT FOUND OR cur<>p_expected THEN RETURN false; END IF;
 DELETE FROM jardim.life_geo_observations o WHERE o.owner_id=own
  AND EXISTS(SELECT 1 FROM jardim.life_geo_evidence e WHERE e.owner_id=own AND e.observation_id=o.id AND e.fingerprint=p_fingerprint)
  AND NOT EXISTS(SELECT 1 FROM jardim.life_geo_evidence e WHERE e.owner_id=own AND e.observation_id=o.id AND e.fingerprint<>p_fingerprint);
 DELETE FROM jardim.life_ingest_sources WHERE owner_id=own AND fingerprint=p_fingerprint;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION jardim.life_ingest_delete(text,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION jardim.life_ingest_delete(text,bigint) TO jardim_sync_runtime;
