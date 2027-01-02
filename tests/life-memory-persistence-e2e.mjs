// Opt-in, non-destructive production smoke. No traces, screenshots, or personal
// record output: only generated batch identifiers, counts, and stage results.
import { createRequire } from "node:module";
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
async function openMemory(page, asset, title) {
  await gallery(page, asset.payload.name);
  await page.getByRole("button", { name: "Abrir lembrança", exact: true }).click();
  await page.getByRole("heading", { name: title, exact: true }).waitFor();
}
async function panelFor(page) {
  const panel = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Persistência da lembrança" }),
  }).last();
  return panel;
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
  const entries = await readBatch(session, "life_entries", (row) => row?.title?.startsWith(batch + " · "));
  const assets = await readBatch(session, "life_assets", (row) => row?.name?.startsWith(batch + "-"));
  assert.equal(entries.length, 30);
  assert.equal(assets.length, 16);
  const asset = assets.find((row) => row.payload.name === batch + "-103.png");
  assert.ok(asset);
  const entry = entries.find((row) => row.id === asset.payload.entryId);
  assert.ok(entry && entry.payload.narrative.toUpperCase().includes("AQUARELA"));
  assert.equal(entry.payload.kind, "event");
  const count = assets.filter((row) => row.payload.entryId === entry.id).length;
  assert.ok(count > 0);
  stage = "fresh hydration";
  const page = await openLife(session);
  await sync(page);
  const mutations = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.origin === origin &&
      ((url.pathname === "/v2/cloud-sync/push" && request.method() === "POST") ||
        (url.pathname.startsWith("/v2/life/media/") && ["PUT", "DELETE"].includes(request.method()))))
      mutations.push(request.method());
  });
  stage = "wait for deployment";
  for (let attempt = 0; attempt < 30; attempt++) {
    await openMemory(page, asset, entry.payload.title);
    if (await page.getByRole("button", { name: "Confirmar persistência na nuvem" }).count()) break;
    await new Promise((resolve) => setTimeout(resolve, 10000));
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByRole("heading", { name: "Minha história", exact: true }).waitFor();
  }
  stage = "cached versus fresh";
  const panel = await panelFor(page);
  await panel.getByText(/Texto confirmado na última leitura/).waitFor();
  await panel.getByText(count + "/" + count + " metadados confirmados", {exact: true}).waitFor();
  assert.equal(await panel.getByText(/verificadas no R2/).count(), 0);
  await panel.getByRole("button", { name: "Confirmar persistência na nuvem" }).click();
  await panel.getByText(/Texto confirmado no PostgreSQL/).waitFor({ timeout: 180000 });
  await panel.getByText(/trecho\(s\) · PostgreSQL confirmado/).waitFor();
  await panel.getByText(count + "/" + count + " verificadas no R2", {exact: true}).waitFor();
  await panel.getByText("Estado de cada mídia", {exact: true}).click();
  assert.equal(await panel.getByText(/SHA-256 R2 verificado/).count(), count);
  pass("fresh PostgreSQL text and OCR confirmed, all linked R2 hashes verified: " + count);
  stage = "local pending edit";
  await page.getByRole("button", { name: "Editar", exact: true }).click();
  const title = page.getByPlaceholder("Título da lembrança");
  await title.fill(entry.payload.title + " — edição local");
  await page.getByRole("button", {name: "Salvar", exact: true}).click();
  await page.getByRole("heading", {name: entry.payload.title + " — edição local", exact: true}).waitFor();
  const pending = await panelFor(page);
  await pending.getByText(/^Sincronização pendente/).first().waitFor();
  await pending.getByRole("button", {name: "Confirmar persistência na nuvem"}).click();
  await pending.getByText(/Leitura autenticada em/).waitFor({timeout: 180000});
  assert.equal(await pending.getByText(/Texto confirmado no PostgreSQL/).count(), 0);
  await pending.getByText(/^Sincronização pendente/).first().waitFor();
  pass("unsent real editor change remains pending after fresh cloud read");
  stage = "remote unchanged";
  const after = await readBatch(session, "life_entries", (row) => row?.id === entry.id);
  assert.equal(after.length, 1);
  assert.deepEqual(after[0], entry);
  const afterAssets = await readBatch(session, "life_assets", (row) => row?.name?.startsWith(batch + "-"));
  assert.equal(afterAssets.length, 16);
  assert.deepEqual(afterAssets, assets);
  assert.deepEqual(mutations, []);
  pass("no cloud writes, new batches or changed revisions");
  console.log("LIFE_MEMORY_PERSISTENCE_E2E PASS " + batch);
} catch {
  console.error("::error::LIFE_MEMORY_PERSISTENCE_E2E failed at " + stage);
  process.exitCode = 1;
} finally {
  if (session) await session.request.post(origin + "/auth/logout", {headers: { Origin: origin }}).catch(() => undefined);
  await session?.close();
  await Promise.all(profiles.map((directory) => rm(directory, {recursive: true, force: true})));
}
