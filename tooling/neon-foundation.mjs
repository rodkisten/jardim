import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { diagnosticSqlState, neonSqlRequest } from "./neon-http.mjs";

const connection = process.env.NEON_DATABASE_URL;
if (!connection) {
  console.error("NEON_DATABASE_URL unavailable in production environment");
  process.exit(1);
}

let stage = "parse connection URL";

function diagnosticQueries(owner, id, mutation) {
  return [
    {
      query:
        "select current_user as identity, current_database() as db, rolbypassrls as bypass from pg_roles where rolname=current_user",
      params: [],
    },
    {
      query: "select set_config('jardim.owner_id',$1,true)",
      params: [owner],
    },
    {
      query:
        "select set_config('jardim.diagnostic_id',$1,true), set_config('jardim.diagnostic_mutation',$2,true)",
      params: [id, mutation],
    },
    {
      query: `DO $
DECLARE
  v_id text := current_setting('jardim.diagnostic_id');
  v_mutation uuid := current_setting('jardim.diagnostic_mutation')::uuid;
  v_owner text := current_setting('jardim.owner_id');
  v_count bigint;
  v_revision bigint;
BEGIN
  SELECT count(*), max(revision) INTO v_count,v_revision
    FROM jardim.sync_write_once(v_mutation,'life_entries',v_id,0,'{"synthetic":true}'::jsonb,false);
  IF v_count <> 1 OR v_revision IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION 'initial write assertion failed';
  END IF;
  SELECT count(*), max(revision) INTO v_count,v_revision
    FROM jardim.sync_write_once(v_mutation,'life_entries',v_id,0,'{"synthetic":true}'::jsonb,false);
  IF v_count <> 1 OR v_revision IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION 'replay assertion failed';
  END IF;
  SELECT count(*) INTO v_count
    FROM jardim.sync_write_once(v_mutation,'life_entries',v_id,0,'{"synthetic":false}'::jsonb,false);
  IF v_count <> 0 THEN RAISE EXCEPTION 'receipt mismatch assertion failed'; END IF;
  PERFORM set_config('jardim.owner_id',v_owner || '-other',true);
  SELECT count(*) INTO v_count FROM jardim.sync_records WHERE record_id=v_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'RLS assertion failed'; END IF;
  PERFORM set_config('jardim.owner_id',v_owner,true);
  SELECT count(*) INTO v_count FROM jardim.sync_records WHERE record_id=v_id AND revision=1;
  IF v_count <> 1 THEN RAISE EXCEPTION 'owner visibility assertion failed'; END IF;
  RAISE EXCEPTION USING ERRCODE='P7001', MESSAGE='synthetic assertions passed; rollback';
END $`,
      params: [],
    },
  ];
}

async function probe() {
  const url = new URL(connection);
  stage = "validate protocol";
  assert.ok(["postgres:", "postgresql:"].includes(url.protocol));
  stage = "validate Neon hostname";
  assert.ok(url.hostname.endsWith(".neon.tech"));
  stage = "validate restricted login name";
  assert.equal(decodeURIComponent(url.username), "jardim_sync_app");
  stage = "validate database name";
  assert.equal(url.pathname, "/jardim_insights");
  console.log("PASS: connection URL shape");
  const owner = "diagnostic-" + randomUUID();
  const id = randomUUID();
  const mutation = randomUUID();
  const queries = diagnosticQueries(owner, id, mutation);
  function request(query) {
    return neonSqlRequest(connection, url.hostname, query);
  }
  stage = "Neon HTTP authentication";
  const response = await request(queries[0]);
  console.log("Neon HTTP status:", response.status);
  if (!response.ok) {
    console.log("SQLSTATE:", await diagnosticSqlState(response));
    throw new Error("neon_http_failed");
  }
  const result = await response.json();
  const identity = result.rows[0];
  stage = "verify database runtime identity";
  assert.equal(identity.identity, "jardim_sync_app");
  assert.equal(identity.db, "jardim_insights");
  assert.equal(identity.bypass, false);
  console.log("PASS: restricted Neon login");
  stage = "transactional LIFE assertions";
  const rollback = await request(queries);
  assert.ok(!rollback.ok);
  const sqlState = await diagnosticSqlState(rollback);
  console.log("SQLSTATE:", sqlState);
  assert.equal(sqlState, "P7001");
  console.log(
    "PASS: LIFE write, replay, mismatch and owner isolation assertions",
  );
  stage = "verify rollback";
  const check = await request([
    queries[1],
    {
      query:
        "select count(*)::int as visible from jardim.sync_records where record_id=$1",
      params: [id],
    },
  ]);
  if (!check.ok) {
    console.log("Neon HTTP status:", check.status);
    console.log("SQLSTATE:", await diagnosticSqlState(check));
    throw new Error("neon_rollback_check_failed");
  }
  const verified = await check.json();
  assert.equal(verified.results[1].rows[0].visible, 0);
  console.log("PASS: synthetic record absent after rollback");
}

try {
  await probe();
} catch {
  console.error("Neon diagnostic failed at:", stage);
  process.exitCode = 1;
}
