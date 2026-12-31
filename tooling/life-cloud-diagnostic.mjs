import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";

const connection = process.env.NEON_DATABASE_URL;
const safeCode = (value) => /^[A-Z0-9]{5}$/.test(String(value ?? "")) ? value : "unavailable";
const category = (value) => {
  const message = String(value ?? "").toLowerCase();
  if (/password authentication failed|invalid password|password does not match/.test(message)) return "password_rejected";
  if (/no password supplied|password is required|missing password/.test(message)) return "password_missing";
  if (/authentication|credential|auth failed/.test(message)) return "authentication";
  if (/could not translate|name or service not known|dns/.test(message)) return "dns";
  if (/connection refused|timeout|timed out|network is unreachable|could not connect/.test(message)) return "network";
  if (/ssl|tls|certificate|channel binding/.test(message)) return "tls";
  if (/endpoint|hostname|host name|connection string|connection url/.test(message)) return "endpoint_or_url";
  if (/database.*not exist|role.*not exist/.test(message)) return "database_or_role";
  if (/json|query|params|batch|header|parameter/.test(message)) return "request_contract";
  if (/permission|privilege|policy/.test(message)) return "authorization";
  return "unclassified";
};

if (!connection) {
  console.error("LIFE cloud: configured=false");
  process.exit(1);
}

let url;
try {
  url = new URL(connection);
  if (!["postgres:", "postgresql:"].includes(url.protocol) ||
    !url.hostname.endsWith(".neon.tech") ||
    decodeURIComponent(url.username) !== "jardim_sync_app" ||
    url.pathname !== "/jardim_insights") throw Error();
} catch {
  console.error("LIFE cloud: configuration shape invalid");
  process.exit(1);
}

const owner = "life-diagnostic-" + randomUUID();
const id = randomUUID();
const source = randomUUID();
const mutation = randomUUID();
const update = randomUUID();
const tombstone = randomUUID();
const record = {
  id, kind: "event", original: "Synthetic record", title: "", narrative: "",
  contextIds: [], createdAt: 0, updatedAt: 0,
  temporal: { precision: "unknown", value: "", end: "", approximate: false },
  investigation: {
    sourceIds: [source], candidateId: source, view: "notebook", query: "",
    filters: { kind: "all", quality: "all", contextId: "", relation: "all", from: "", to: "" },
    question: "Synthetic question", notes: "", hypothesis: "Synthetic hypothesis",
    review: "plausible", reviewedAt: 1, updatedAt: 1,
  },
};
// Only generated UUIDs and fixed synthetic strings enter the SQL literals.
const payload = JSON.stringify(record);
const nextPayload = JSON.stringify({ ...record, investigation: { ...record.investigation, notes: "Synthetic revision", updatedAt: 2 } });
const assertions = `DO $$
DECLARE n bigint; rev bigint;
BEGIN
  SELECT count(*), max(revision) INTO n,rev FROM jardim.sync_write_once('${mutation}','life_entries','${id}',0,'${payload}'::jsonb,false);
  IF n <> 1 OR rev IS DISTINCT FROM 1 THEN RAISE EXCEPTION 'write'; END IF;
  SELECT count(*) INTO n FROM jardim.sync_records WHERE record_id='${id}' AND payload->'investigation' = '${JSON.stringify(record.investigation)}'::jsonb;
  IF n <> 1 THEN RAISE EXCEPTION 'payload'; END IF;
  SELECT count(*),max(revision) INTO n,rev FROM jardim.sync_write_once('${mutation}','life_entries','${id}',0,'${payload}'::jsonb,false);
  IF n <> 1 OR rev IS DISTINCT FROM 1 THEN RAISE EXCEPTION 'replay'; END IF;
  SELECT count(*) INTO n FROM jardim.sync_write_once('${update}','life_entries','${id}',0,'${nextPayload}'::jsonb,false);
  IF n <> 0 THEN RAISE EXCEPTION 'CAS'; END IF;
  SELECT count(*),max(revision) INTO n,rev FROM jardim.sync_write_once('${randomUUID()}','life_entries','${id}',1,'${nextPayload}'::jsonb,false);
  IF n <> 1 OR rev IS DISTINCT FROM 2 THEN RAISE EXCEPTION 'update'; END IF;
  PERFORM set_config('jardim.owner_id','${owner}-other',true);
  SELECT count(*) INTO n FROM jardim.sync_records WHERE record_id='${id}';
  IF n <> 0 THEN RAISE EXCEPTION 'isolation'; END IF;
  PERFORM set_config('jardim.owner_id','${owner}',true);
  SELECT count(*),max(revision) INTO n,rev FROM jardim.sync_write_once('${tombstone}','life_entries','${id}',2,NULL,true);
  IF n <> 1 OR rev IS DISTINCT FROM 3 THEN RAISE EXCEPTION 'tombstone'; END IF;
  SELECT count(*) INTO n FROM jardim.sync_records WHERE record_id='${id}' AND deleted AND payload IS NULL;
  IF n <> 1 THEN RAISE EXCEPTION 'deleted payload'; END IF;
END $$`;
const setOwner = { query: "select set_config('jardim.owner_id',$1,true)", params: [owner] };
const identity = { query: "select current_user as identity, current_database() as db, rolbypassrls as bypass from pg_roles where rolname=current_user", params: [] };
async function request(host, body, raw = false) {
  try {
    const response = await fetch("https://" + host + "/sql", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Neon-Connection-String": connection,
        "Neon-Raw-Text-Output": String(raw),
        "Neon-Array-Mode": "false",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
    let data;
    try { data = await response.json(); } catch { data = {}; }
    return { ok: response.ok, status: response.status, data };
  } catch { return { ok: false, status: 0, data: {} }; }
}
function report(label, result) {
  console.log(label + ": HTTP " + result.status + " SQLSTATE=" + safeCode(result.data?.code) +
    " category=" + (result.ok ? "ok" : category(result.data?.message)));
}
const single = await request(url.hostname, { query: "select 1 as ok", params: [] });
report("HTTP single", single);
const batch = await request(url.hostname, { queries: [identity, setOwner] });
report("HTTP batch (current contract)", batch);
const raw = await request(url.hostname, { queries: [identity, setOwner] }, true);
report("HTTP batch (raw mode)", raw);
if (url.hostname.includes("-pooler.")) {
  const direct = await request(url.hostname.replace("-pooler.", "."), { queries: [identity, setOwner] });
  report("HTTP direct endpoint variant", direct);
}
let verified = false;
if (batch.ok) {
  const row = batch.data?.results?.[0]?.rows?.[0];
  if (row?.identity === "jardim_sync_app" && row.db === "jardim_insights" && row.bypass === false) {
    const rollback = await request(url.hostname, { queries: [
      setOwner, { query: assertions, params: [] },
      { query: "DO $$ BEGIN RAISE EXCEPTION USING ERRCODE='P7001', MESSAGE='rollback synthetic'; END $$", params: [] },
    ] });
    report("HTTP synthetic transaction", rollback);
    const check = await request(url.hostname, { queries: [setOwner,
      { query: "select count(*)::int as visible from jardim.sync_records where record_id=$1", params: [id] },
    ] });
    verified = !rollback.ok && rollback.data?.code === "P7001" &&
      check.ok && check.data?.results?.[1]?.rows?.[0]?.visible === 0;
  }
}
console.log("HTTP rollback assertions: " + (verified ? "PASS" : "FAIL"));

// Direct PostgreSQL probe differentiates credentials/schema from the HTTP transport.
// Never echo the URL, subprocess arguments, stdout containing unexpected values, or stderr.
const sql = `BEGIN;
SELECT set_config('jardim.owner_id','${owner}',true) IS NOT NULL;
DO $$ BEGIN IF current_user <> 'jardim_sync_app' OR current_database() <> 'jardim_insights' OR (SELECT rolbypassrls FROM pg_roles WHERE rolname=current_user) THEN RAISE EXCEPTION 'identity'; END IF; END $$;
${assertions};
ROLLBACK;
BEGIN;
SELECT set_config('jardim.owner_id','${owner}',true) IS NOT NULL;
DO $$ BEGIN IF EXISTS (SELECT 1 FROM jardim.sync_records WHERE record_id='${id}') THEN RAISE EXCEPTION 'rollback'; END IF; END $$;
ROLLBACK;
SELECT 'LIFE_SQL_PASS';`;
const pg = spawnSync("psql", ["-X", "-qAt", "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=sqlstate"], {
  env: {
    ...process.env,
    PGHOST: url.hostname, PGPORT: url.port || "5432",
    PGUSER: decodeURIComponent(url.username), PGPASSWORD: decodeURIComponent(url.password),
    PGDATABASE: decodeURIComponent(url.pathname.slice(1)), PGSSLMODE: "require",
    PGCONNECT_TIMEOUT: "10", NEON_DATABASE_URL: "",
  },
  input: sql, encoding: "utf8", timeout: 30000,
});
const directOk = pg.status === 0 && pg.stdout?.split(/\r?\n/).includes("LIFE_SQL_PASS");
console.log("PostgreSQL rollback assertions: " + (directOk ? "PASS" : "FAIL") +
  " SQLSTATE=" + safeCode(pg.stderr?.match(/(?:ERROR|FATAL):\s+([A-Z0-9]{5})\b/)?.[1]) +
  " category=" + (directOk ? "ok" : category(pg.stderr)) +
  " exit=" + (pg.status ?? "unavailable") + " spawn=" + (["ENOENT", "ETIMEDOUT", "EACCES"].includes(pg.error?.code) ? pg.error.code : "none"));
if (!verified || !directOk) process.exitCode = 1;
