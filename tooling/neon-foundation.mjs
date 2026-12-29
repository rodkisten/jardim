import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const connection = process.env.NEON_DATABASE_URL;
if (!connection) {
  console.error("NEON_DATABASE_URL unavailable in production environment");
  process.exit(1);
}

async function probe() {
  const url = new URL(connection);
  assert.ok(["postgres:", "postgresql:"].includes(url.protocol));
  assert.ok(url.hostname.endsWith(".neon.tech"));
  assert.equal(decodeURIComponent(url.username), "jardim_sync_app");
  assert.equal(url.pathname, "/jardim_insights");
  const owner = "diagnostic-" + randomUUID();
  const id = randomUUID();
  const mutation = randomUUID();
  const queries = [
    {
      query: "select current_user as identity, current_database() as db, rolbypassrls as bypass from pg_roles where rolname=current_user",
      params: [],
    },
    {
      query: "select set_config('jardim.owner_id',$1,true)",
      params: [owner],
    },
    {
      query: "select revision from jardim.sync_write_once($1::uuid,'life_entries',$2,0,'{\"synthetic\":true}'::jsonb,false)",
      params: [mutation, id],
    },
    {
      query: "select revision from jardim.sync_write_once($1::uuid,'life_entries',$2,0,'{\"synthetic\":true}'::jsonb,false)",
      params: [mutation, id],
    },
    {
      query: "select set_config('jardim.owner_id',$1,true)",
      params: [owner + "-other"],
    },
    {
      query: "select count(*)::int as visible from jardim.sync_records where record_id=$1",
      params: [id],
    },
    // Deliberately abort the entire transaction; no synthetic record survives.
    { query: "select 1/0", params: [] },
  ];
  async function request(batch) {
    return fetch("https://" + url.hostname + "/sql", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Neon-Connection-String": connection,
        "Neon-Raw-Text-Output": "false",
        "Neon-Array-Mode": "false",
      },
      body: JSON.stringify({ queries: batch }),
      signal: AbortSignal.timeout(30000),
    });
  }
  const response = await request(queries.slice(0, 2));
  assert.ok(response.ok);
  const result = await response.json();
  const identity = result.results[0].rows[0];
  assert.equal(identity.identity, "jardim_sync_app");
  assert.equal(identity.db, "jardim_insights");
  assert.equal(identity.bypass, false);
  console.log("PASS: restricted Neon login");
  const rollback = await request(queries);
  assert.ok(!rollback.ok);
  const failure = await rollback.json();
  assert.equal(failure.code, "22012");
  console.log("PASS: LIFE write/replay statements reached intentional rollback");
  const check = await request([
    queries[1],
    {
      query: "select count(*)::int as visible from jardim.sync_records where record_id=$1",
      params: [id],
    },
  ]);
  assert.ok(check.ok);
  const verified = await check.json();
  assert.equal(verified.results[1].rows[0].visible, 0);
  console.log("PASS: synthetic record absent after rollback");
}

try {
  await probe();
} catch {
  console.error("Neon diagnostic failed; details suppressed to protect credentials");
  process.exitCode = 1;
}
