// Read-only batch recovery probe. Never print payloads, cookies or credentials.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

const origin = "https://jardim.migos.club";
const batch = process.env.LIFE_DEMO_BATCH;
let cookie = "";
let stage = "login";

async function request(path, init = {}) {
  return fetch(origin + path, {
    ...init,
    redirect: "manual",
    headers: { Origin: origin, Cookie: cookie, ...init.headers },
    signal: AbortSignal.timeout(30000),
  });
}

async function collect(collection, match) {
  let cursor = "";
  let pages = 0;
  let invalidShape = 0;
  const matches = [];
  do {
    const params = new URLSearchParams({
      collection,
      afterId: cursor,
      limit: "100",
    });
    const response = await request("/v2/cloud-sync/pull?" + params);
    console.log(collection + " HTTP=" + response.status);
    assert.ok(response.ok);
    const data = await response.json();
    assert.ok(Array.isArray(data.records));
    for (const row of data.records) {
      if (
        typeof row.id !== "string" ||
        typeof row.revision !== "string" ||
        typeof row.updated_at !== "string" ||
        typeof row.deleted !== "boolean" ||
        (!row.deleted && (!row.payload || typeof row.payload !== "object"))
      ) invalidShape++;
      if (!row.deleted && match(row.payload)) matches.push(row);
    }
    cursor = data.nextAfterId;
    assert.ok(++pages <= 40);
  } while (cursor);
  console.log("LIFE_PROBE " + collection + " batch=" + matches.length + " invalidShape=" + invalidShape);
  return matches;
}

try {
  assert.match(batch, /^DEMO-[a-f0-9]{8}$/);
  assert.ok(process.env.JARDIM_PASSWORD);
  const login = await request("/auth/login", {
    method: "POST",
    body: new URLSearchParams({ password: process.env.JARDIM_PASSWORD }),
  });
  console.log("LOGIN_HTTP=" + login.status);
  assert.equal(login.status, 303);
  cookie = login.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
  assert.ok(cookie);
  stage = "status";
  const status = await request("/v2/cloud-sync/status");
  assert.ok(status.ok && (await status.json()).ready);
  console.log("PASS: production Neon ready");
  stage = "batch counts";
  const entries = await collect("life_entries", (row) => row?.title?.startsWith(batch + " · "));
  const contexts = await collect("life_contexts", (row) => row?.name?.endsWith(" " + batch));
  const assets = await collect("life_assets", (row) => row?.name?.startsWith(batch + "-"));
  stage = "asset integrity";
  let verified = 0;
  for (const row of assets) {
    const response = await request("/v2/life/media/" + row.id);
    if (!response.ok) continue;
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length === row.payload.size && createHash("sha256").update(bytes).digest("hex") === row.payload.sha256) verified++;
  }
  console.log("LIFE_BATCH_COUNTS " + JSON.stringify({ batch, entries: entries.length, contexts: contexts.length, assets: assets.length, verified }));
} catch {
  console.error("::error::LIFE_PROBE_FAILED " + stage);
  process.exitCode = 1;
} finally {
  if (cookie) await request("/auth/logout", { method: "POST" }).catch(() => undefined);
}
