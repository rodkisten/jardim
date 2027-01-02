// Opt-in, non-destructive production smoke. No traces, screenshots, or personal
// record output: only generated batch identifiers, counts, and stage results.
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";

const require = createRequire(process.env.LIFE_BROWSER + "/package.json");
const { webkit } = require("playwright");
const origin = "https://jardim.migos.club";
let stage = "login";
let session;
const profiles = [];

async function cleanProfile() {
  const directory = await mkdtemp(join(tmpdir(), "jardim-life-e2e-"));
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
async function localHash(page, id, corrupt = false) {
  return page.evaluate(async ({id, corrupt}) => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open("jardim-v1");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      const blob = await new Promise((resolve, reject) => {
        const tx = db.transaction(["lifeAssets", "lifeIntents"], corrupt ? "readwrite" : "readonly");
        const assets = tx.objectStore("lifeAssets");
        let blob;
        tx.oncomplete = () => resolve(blob);
        tx.onabort = () => reject(Error("local transaction aborted"));
        const intent = tx.objectStore("lifeIntents").get(["life_assets", id]);
        intent.onsuccess = () => {
          if (intent.result) { tx.abort(); return; }
          const request = assets.get(id);
          request.onsuccess = () => {
            const row = request.result;
            if (!row || !(row.blob instanceof Blob)) { tx.abort(); return; }
            blob = corrupt ? new Blob([new Uint8Array(row.blob.size)], {type: row.blob.type}) : row.blob;
            // Deliberate corruption only in this disposable browser profile.
            if (corrupt) assets.put({...row, blob});
          };
        };
      });
      const digest = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
      return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
    } finally { db.close(); }
  }, {id, corrupt});
}
async function requireRemote(context, row) {
  const r = await context.request.get(origin + "/v2/life/media/" + row.id);
  assert.ok(r.ok());
  const bytes = await r.body();
  assert.equal(bytes.length, row.payload.size);
  assert.equal(createHash("sha256").update(bytes).digest("hex"), row.payload.sha256);
}
try {
  assert.ok(process.env.JARDIM_PASSWORD);
  session = await cleanProfile();
  const login = await session.request.post(origin + "/auth/login", {
    headers: { Origin: origin }, form: { password: process.env.JARDIM_PASSWORD }, maxRedirects: 0,
  });
  assert.equal(login.status(), 303);
  await ready(session);
  stage = "remote baseline";
  const assets = await readBatch(session, "life_assets", (row) => row?.name?.startsWith(batch + "-"));
  assert.equal(assets.length, 16);
  const row = assets.find((row) => row.payload.name === batch + "-100.png");
  assert.ok(row);
  await requireRemote(session, row);
  stage = "fresh hydration";
  const page = await openLife(session);
  await sync(page);
  assert.equal(await localHash(page, row.id), row.payload.sha256);
  pass("fresh WebKit hydrated verified R2 bytes");
  stage = "wait for deployment";
  for (let attempt = 0; attempt < 30; attempt++) {
    await gallery(page, row.payload.name);
    if (await page.getByRole("button", {name: "Verificar e recuperar cópia R2"}).count()) break;
    await new Promise((resolve) => setTimeout(resolve, 10000));
    await page.reload({waitUntil: "domcontentloaded"});
    await page.getByRole("heading", {name: "Minha história", exact: true}).waitFor();
  }
  const mutations = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.origin === origin &&
      ((url.pathname === "/v2/cloud-sync/push" && request.method() === "POST") ||
        (url.pathname.startsWith("/v2/life/media/") && ["PUT", "DELETE"].includes(request.method()))))
      mutations.push(request.method());
  });
  stage = "verify matching copy";
  await page.getByRole("button", {name: "Verificar e recuperar cópia R2"}).click();
  await page.getByText("Cópias local e R2 verificadas por SHA-256.", {exact: true}).waitFor({timeout: 180000});
  pass("authenticated cloud copy verified");
  stage = "local-only corruption";
  await page.getByRole("button", {name: "Fechar galeria"}).click();
  assert.notEqual(await localHash(page, row.id, true), row.payload.sha256);
  await page.reload({waitUntil: "domcontentloaded"});
  await page.getByRole("heading", {name: "Minha história", exact: true}).waitFor();
  await gallery(page, row.payload.name);
  stage = "repair";
  await page.getByRole("button", {name: "Verificar e recuperar cópia R2"}).click();
  await page.getByText("Cópia local recuperada do R2 e SHA-256 confirmado.", {exact: true}).waitFor({timeout: 180000});
  assert.equal(await localHash(page, row.id), row.payload.sha256);
  pass("same-size corrupted local bytes restored from R2");
  stage = "remote unchanged";
  const after = await readBatch(session, "life_assets", (item) => item?.name?.startsWith(batch + "-"));
  assert.equal(after.length, 16);
  const actual = after.find((item) => item.id === row.id);
  assert.deepEqual(actual, row);
  await requireRemote(session, actual);
  assert.deepEqual(mutations, []);
  pass("PostgreSQL revision and R2 object unchanged; zero cloud writes");
  console.log("LIFE_MEDIA_RECOVERY_E2E PASS " + batch);
} catch {
  console.error("::error::LIFE_MEDIA_RECOVERY_E2E failed at " + stage);
  process.exitCode = 1;
} finally {
  if (session) await session.request.post(origin + "/auth/logout", {headers: { Origin: origin }}).catch(() => undefined);
  await session?.close();
  await Promise.all(profiles.map((directory) => rm(directory, {recursive: true, force: true})));
}
