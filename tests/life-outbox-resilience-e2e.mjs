// Opt-in, non-destructive production smoke. No traces, screenshots, or personal
// record output: only generated batch identifiers, counts, and stage results.
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";

const require = createRequire(process.env.LIFE_BROWSER + "/package.json");
const { webkit } = require("playwright");
const origin = "https://jardim.migos.club";
let stage = "login";
let session;
let original;
let mutation;
let directory;
let lostReceipt;
const profiles = [];

async function cleanProfile() {
  directory = await mkdtemp(join(tmpdir(), "jardim-life-e2e-"));
  profiles.push(directory);
  return webkit.launchPersistentContext(directory, { viewport: { width: 390, height: 844 } });
}
const batch = "DEMO-ad3a2335";
const pass = (message) => console.log("PASS: " + message);

async function ready(context) {
  for (let attempt = 0; attempt < 30; attempt++) {
    const response = await context.request.get(origin + "/v2/cloud-sync/status");
    if (response.ok() && (await response.json()).ready === true) return;
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
  throw new Error("runtime unavailable");
}

async function readBatch(context, collection, predicate) {
  let cursor = "";
  const result = [];
  for (let page = 0; page < 40; page++) {
    const response = await context.request.get(origin + "/v2/cloud-sync/pull", {
      params: { collection, afterId: cursor, limit: "100" },
    });
    assert.ok(response.ok());
    const data = await response.json();
    result.push(...data.records.filter((row) => !row.deleted && predicate(row.payload)));
    if (!data.nextAfterId) return result;
    cursor = data.nextAfterId;
  }
  throw new Error("pagination limit");
}

async function openLife(context) {
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  await page.goto(origin + "/life", { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Minha história", exact: true }).waitFor();
  return page;
}

async function sync(page) {
  await page.getByRole("button", { name: "Sincronizar LIFE", exact: true }).click();
  await page.getByRole("button", { name: "Sincronizar LIFE", exact: true }).waitFor({ timeout: 180000 });
  await page.getByText(/0 na fila · 0 conflitos · 0 incompletas\./).waitFor({
    timeout: 180000,
  });
}

async function gallery(page, name) {
  await page.getByRole("button", {name: "Acervo", exact: true}).click();
  const asset = page.getByRole("button", {name: "Abrir " + name, exact: true});
  for (let attempt = 0; attempt < 20 && !(await asset.count()); attempt++) {
    const more = page.getByRole("button", {name: "Mostrar mais arquivos"});
    if (!(await more.count())) break;
    await more.click();
  }
  await asset.click();
}
async function openMemory(page, asset, title) {
  await gallery(page, asset.payload.name);
  await page.getByRole("button", { name: "Abrir lembrança", exact: true }).click();
  await page.getByRole("heading", { name: title, exact: true }).waitFor();
}
async function login(context) {
  const response = await context.request.post(origin + "/auth/login", {
    headers: { Origin: origin }, form: { password: process.env.JARDIM_PASSWORD }, maxRedirects: 0,
  });
  assert.equal(response.status(), 303);
  await ready(context);
}
async function remoteEntry(context, id) {
  const rows = await readBatch(context, "life_entries", (row) => row?.id === id);
  assert.equal(rows.length, 1);
  return rows[0];
}
async function verifyMedia(context, assets) {
  for (const row of assets) {
    const r = await context.request.get(origin + "/v2/life/media/" + row.id);
    assert.ok(r.ok());
    const bytes = await r.body();
    assert.equal(bytes.length, row.payload.size);
    assert.equal(createHash("sha256").update(bytes).digest("hex"), row.payload.sha256);
  }
}
async function localQueue(page, id) {
  return page.evaluate(async (id) => {
    async function read(database, store, key) {
      const db = await new Promise((resolve, reject) => {
        const req = indexedDB.open(database);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      try {
        return await new Promise((resolve, reject) => {
          const tx = db.transaction(store, "readonly");
          const table = tx.objectStore(store);
          const req = key ? table.get(key) : table.getAll();
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });
      } finally { db.close(); }
    }
    const intent = await read("jardim-v1", "lifeIntents", ["life_entries", id]);
    const all = await read("jardim-cloud-sync", "outbox");
    const queue = all.filter((item) => item.collection === "life_entries" && item.id === id);
    return { token: intent?.token ?? null, queue: queue.map((item) => ({
      key: item.key, state: item.state, attempts: item.attempts, nextAt: item.nextAt,
    })) };
  }, id);
}
async function waitQueue(page, predicate, timeout = 180000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const state = await localQueue(page, original.id);
    if (predicate(state)) return state;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("durable queue timeout");
}
async function restoreOriginal(context) {
  const current = await remoteEntry(context, original.id);
  if (isDeepStrictEqual(current.payload, original.payload)) return;
  // Only revert our exact acknowledged mutation; refuse to overwrite a concurrent edit.
  assert.ok(mutation);
  assert.equal(BigInt(current.revision), BigInt(original.revision) + 1n);
  assert.deepEqual(current.payload, mutation.payload);
  const response = await context.request.post(origin + "/v2/cloud-sync/push", {
    headers: { Origin: origin },
    data: { mutationId: randomUUID(), collection: "life_entries", id: original.id,
      expectedRevision: Number(current.revision), deleted: false, payload: original.payload },
  });
  assert.ok(response.ok());
  const restored = await remoteEntry(context, original.id);
  assert.equal(BigInt(restored.revision), BigInt(original.revision) + 2n);
  assert.deepEqual(restored.payload, original.payload);
  pass("original demo payload restored through CAS; no concurrent overwrite");
}

try {
  assert.ok(process.env.JARDIM_PASSWORD);
  session = await cleanProfile();
  await login(session);
  stage = "baseline remote entries";
  const entries = await readBatch(session, "life_entries", (row) => row?.title?.startsWith(batch + " · "));
  stage = "baseline remote assets";
  const assets = await readBatch(session, "life_assets", (row) => row?.name?.startsWith(batch + "-"));
  console.log("Demo baseline " + JSON.stringify({entries: entries.length, assets: assets.length, temporaryTitles: entries.filter((row) => / · R3-\d+$/.test(row.payload.title)).length}));
  assert.equal(entries.length, 30);
  assert.equal(assets.length, 16);
  stage = "baseline demo identity";
  const asset = assets.find((row) => row.payload.name === batch + "-103.png");
  assert.ok(asset);
  original = entries.find((row) => row.id === asset.payload.entryId);
  assert.ok(original && original.payload.kind === "event");
  const previousMarker = " · R3-53290101063";
  if (original.payload.title.endsWith(previousMarker)) {
    // Repair only the title suffix left by the first smoke; preserve every other current field.
    const payload = { ...original.payload, title: original.payload.title.slice(0, -previousMarker.length) };
    const response = await session.request.post(origin + "/v2/cloud-sync/push", {
      headers: { Origin: origin }, data: { mutationId: randomUUID(), collection: "life_entries", id: original.id,
        expectedRevision: Number(original.revision), deleted: false, payload },
    });
    assert.ok(response.ok());
    const clean = await remoteEntry(session, original.id);
    assert.equal(BigInt(clean.revision), BigInt(original.revision) + 1n);
    assert.deepEqual(clean.payload, payload);
    original = clean;
    pass("previous smoke title marker removed through exact-revision CAS; all other fields preserved");
  }
  assert.ok(!original.payload.title.includes(" · R3-"));
  const linked = assets.filter((row) => row.payload.entryId === original.id);
  stage = "baseline media integrity";
  await verifyMedia(session, linked);
  pass("baseline linked R2 integrity");
  stage = "baseline open LIFE";
  const page = await openLife(session);
  stage = "baseline hydrate LIFE";
  await sync(page);
  pass("baseline hydrated without pending or incomplete operations");
  stage = "wait for deployed recovery";
  for (let attempt = 0; attempt < 30; attempt++) {
    await page.getByRole("button", {name: "Privacidade e recuperação"}).click();
    if (await page.getByText(/A fila sobrevive ao fechamento do navegador/).count()) break;
    await new Promise((resolve) => setTimeout(resolve, 10000));
    await page.reload({waitUntil: "domcontentloaded"});
    await page.getByRole("heading", { name: "Minha história", exact: true }).waitFor();
  }
  await page.getByText(/A fila sobrevive ao fechamento do navegador/).waitFor();
  await page.getByRole("checkbox", {name: /Autorizo sincronizar automaticamente/}).check();
  assert.equal(await page.evaluate(() => localStorage.getItem("jardim-life-cloud-consent-v1")), "yes");
  await page.bringToFront();
  await page.getByRole("button", {name: "Voltar", exact: true}).click();
  await openMemory(page, asset, original.payload.title);
  stage = "offline editor";
  const unexpected = [];
  // Intercept the real page fetch boundary, not browser network routing (which can be bypassed).
  // The first target request reaches PostgreSQL; the page receives a rejected promise instead.
  await page.evaluate((id) => {
    const nativeFetch = window.fetch.bind(window);
    window.__lifeR3 = { armed: false, mutation: null, receipt: null, failed: false, unexpected: [] };
    window.fetch = async (input, init) => {
      const path = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, location.href).pathname;
      if (path.startsWith("/v2/life/media/") && ["PUT", "DELETE"].includes(init?.method)) {
        window.__lifeR3.unexpected.push("media write");
        throw new TypeError("R3 blocked unrelated write");
      }
      if (path !== "/v2/cloud-sync/push") return nativeFetch(input, init);
      const body = JSON.parse(init.body);
      const state = window.__lifeR3;
      if (body.collection !== "life_entries" || body.id !== id) {
        state.unexpected.push("other write");
        throw new TypeError("R3 blocked unrelated write");
      }
      if (!state.armed || state.mutation) throw new TypeError("R3 connection unavailable");
      state.mutation = body;
      try {
        const response = await nativeFetch(input, init);
        if (!response.ok) throw new Error("remote rejected");
        state.receipt = (await response.clone().json()).record;
      } catch {
        state.failed = true;
      }
      throw new TypeError("R3 lost acknowledgment");
    };
  }, original.id);
  await session.setOffline(true);
  await page.getByRole("button", {name: "Editar", exact: true}).click();
  const editedTitle = original.payload.title + " · R3-" + process.env.GITHUB_RUN_ID;
  await page.getByPlaceholder("Título da lembrança").fill(editedTitle);
  await page.getByRole("button", {name: "Salvar", exact: true}).click();
  await page.getByRole("heading", {name: editedTitle, exact: true}).waitFor();
  const offline = await waitQueue(page, (state) => !!state.token && state.queue.length === 0);
  pass("real offline editor retained a durable intent");
  stage = "reconnection and dropped receipt";
  await page.evaluate(() => { window.__lifeR3.armed = true; });
  await session.setOffline(false);
  await page.bringToFront();
  try {
    await page.waitForFunction(() => window.__lifeR3.receipt || window.__lifeR3.failed, undefined, { timeout: 180000 });
  } finally {
    const observed = await page.evaluate(() => ({
      mutation: window.__lifeR3.mutation, receipt: window.__lifeR3.receipt, unexpected: window.__lifeR3.unexpected,
    }));
    mutation = observed.mutation;
    lostReceipt = observed.receipt;
    unexpected.push(...observed.unexpected);
  }
  assert.ok(mutation && lostReceipt);
  assert.equal(mutation.expectedRevision, Number(original.revision));
  assert.ok(mutation.payload.title.endsWith(" · R3-" + process.env.GITHUB_RUN_ID));
  assert.equal(BigInt(lostReceipt.revision), BigInt(original.revision) + 1n);
  assert.deepEqual(lostReceipt.payload, mutation.payload);
  assert.equal(mutation.mutationId, offline.token);
  const pending = await waitQueue(page, (state) => state.token === offline.token &&
    state.queue.length === 1 && state.queue[0].key === offline.token &&
    state.queue[0].state === "pending" && state.queue[0].attempts >= 1);
  assert.ok(pending.queue[0].nextAt > 0);
  const committed = await remoteEntry(session, original.id);
  assert.equal(committed.revision, lostReceipt.revision);
  assert.deepEqual(committed.payload, mutation.payload);
  pass("real PostgreSQL commit with lost receipt; same mutation key and durable retry retained");
  stage = "reopen persistent WebKit";
  await session.close();
  session = undefined;
  session = await webkit.launchPersistentContext(directory, {viewport: {width: 390, height: 844}});
  await login(session);
  await session.addInitScript(({id, key}) => {
    const nativeFetch = window.fetch.bind(window);
    window.__lifeR3Replay = { count: 0, unexpected: [] };
    window.fetch = async (input, init) => {
      const path = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, location.href).pathname;
      if (path.startsWith("/v2/life/media/") && ["PUT", "DELETE"].includes(init?.method)) {
        window.__lifeR3Replay.unexpected.push("media write");
        throw new TypeError("R3 blocked unrelated write");
      }
      if (path === "/v2/cloud-sync/push") {
        const body = JSON.parse(init.body);
        if (body.collection !== "life_entries" || body.id !== id || body.mutationId !== key) {
          window.__lifeR3Replay.unexpected.push("unexpected replay");
          throw new TypeError("R3 blocked unrelated write");
        }
        window.__lifeR3Replay.count++;
      }
      return nativeFetch(input, init);
    };
  }, {id: original.id, key: mutation.mutationId});
  const reopened = await openLife(session);
  await reopened.bringToFront();
  assert.equal(await reopened.evaluate(() => localStorage.getItem("jardim-life-cloud-consent-v1")), "yes");
  await waitQueue(reopened, (state) => state.token === null && state.queue.length === 0);
  const replayCount = await reopened.evaluate(() => window.__lifeR3Replay.count);
  assert.ok(replayCount >= 1);
  const replayed = await remoteEntry(session, original.id);
  assert.equal(replayed.revision, lostReceipt.revision);
  assert.deepEqual(replayed.payload, mutation.payload);
  pass("automatic reopen replay kept the same mutation ID and PostgreSQL revision; journal drained");
  stage = "idempotent subsequent sync";
  await sync(reopened);
  const replayState = await reopened.evaluate(() => window.__lifeR3Replay);
  assert.equal(replayState.count, replayCount);
  assert.deepEqual([...unexpected, ...replayState.unexpected], []);
  const finalAssets = await readBatch(session, "life_assets", (row) => row?.name?.startsWith(batch + "-"));
  assert.deepEqual(finalAssets, assets);
  await verifyMedia(session, linked);
  pass("next sync did not repeat the mutation; linked R2 files and hashes unchanged");
  stage = "restore demo";
  await reopened.close();
  await restoreOriginal(session);
  const finalEntries = await readBatch(session, "life_entries", (row) => row?.title?.startsWith(batch + " · "));
  assert.equal(finalEntries.length, 30);
  console.log("LIFE_OUTBOX_RESILIENCE_E2E PASS " + batch);
} catch {
  console.error("::error::LIFE_OUTBOX_RESILIENCE_E2E failed at " + stage);
  process.exitCode = 1;
} finally {
  if (original && process.exitCode) {
    try {
      if (session) {
        await session.setOffline(false);
        for (const page of session.pages()) await page.close();
      } else {
        session = await cleanProfile();
        await login(session);
      }
      if (mutation) await restoreOriginal(session);
      else {
        const current = await remoteEntry(session, original.id);
        const marker = " · R3-" + process.env.GITHUB_RUN_ID;
        if (current.payload.title === original.payload.title + marker && BigInt(current.revision) === BigInt(original.revision) + 1n) {
          const payload = { ...current.payload, title: original.payload.title };
          const response = await session.request.post(origin + "/v2/cloud-sync/push", {
            headers: { Origin: origin }, data: { mutationId: randomUUID(), collection: "life_entries", id: original.id,
              expectedRevision: Number(current.revision), deleted: false, payload },
          });
          assert.ok(response.ok());
          assert.deepEqual((await remoteEntry(session, original.id)).payload, payload);
          pass("unobserved smoke title marker removed with CAS, preserving other fields");
        } else if (current.payload.title.endsWith(marker)) throw new Error("concurrent revision");
      }
    } catch {
      console.error("::error::Demo restore stopped safely; verify exact revision before manual recovery.");
    }
  }
  if (session) await session.request.post(origin + "/auth/logout", {headers: { Origin: origin }}).catch(() => undefined);
  await session?.close();
  await Promise.all(profiles.map((directory) => rm(directory, {recursive: true, force: true})));
}
