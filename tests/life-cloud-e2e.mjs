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
let fresh;
const profiles = [];

async function cleanProfile() {
  const directory = await mkdtemp(join(tmpdir(), "jardim-life-e2e-"));
  profiles.push(directory);
  return webkit.launchPersistentContext(directory, { viewport: { width: 390, height: 844 } });
}
let batch = process.env.LIFE_DEMO_BATCH || "";
const normalize = (value) =>
  value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toUpperCase();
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

async function seed(page) {
  for (let attempt = 0; attempt < 12; attempt++) {
    await page.getByRole("button", { name: "Privacidade e recuperação" }).click();
    if (await page.getByText("Textos são confirmados antes das imagens.", { exact: true }).count()) break;
    await new Promise((resolve) => setTimeout(resolve, 10000));
    await page.reload({ waitUntil: "domcontentloaded" });
  }
  const panel = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Acervo de demonstração" }),
  }).last();
  await panel.getByLabel("Quantidade").selectOption("30");
  if (batch) await panel.getByLabel("Retomar lote existente").fill(batch);
  page.once("dialog", (dialog) => dialog.accept());
  await panel.getByRole("button", { name: batch ? "Retomar e sincronizar" : "Gerar e sincronizar" }).click();
  const label = panel.getByText(/^DEMO-[a-f0-9]{8} · /);
  await label.waitFor();
  batch = (await label.innerText()).match(/^DEMO-[a-f0-9]{8}/)?.[0] ?? "";
  assert.ok(batch);
  console.log("LIFE_DEMO_BATCH=" + batch);
  try {
    await panel.getByText(/Lote confirmado pelo banco remoto|Operação interrompida|Sincronização incompleta\. Retome/).waitFor({ timeout: 300000 });
    console.log("DEMO_PROGRESS " + (await panel.getByRole("status").innerText()).replace(/\n/g, " | "));
    assert.ok(await panel.getByText(/Lote confirmado pelo banco remoto/).count());
  } catch {
    const status = await panel.getByRole("status").innerText().catch(() => "unavailable");
    console.log("DEMO_PROGRESS " + status.replace(/\n/g, " | ").slice(0, 350));
    throw new Error("demo incomplete");
  }
  await panel.getByText("52/52 registros confirmados pelo servidor").waitFor();
  pass("seed 52/52 confirmed by application");
}

async function verifyRemote(context) {
  const entries = await readBatch(context, "life_entries", (row) =>
    row?.title?.startsWith(batch + " · "),
  );
  const contexts = await readBatch(context, "life_contexts", (row) =>
    row?.name?.endsWith(" " + batch),
  );
  const assets = await readBatch(context, "life_assets", (row) =>
    row?.name?.startsWith(batch + "-"),
  );
  console.log("LIFE_REMOTE_COUNTS " + JSON.stringify({ entries: entries.length, contexts: contexts.length, assets: assets.length }));
  assert.equal(entries.length, 30);
  assert.equal(contexts.length, 12);
  assert.equal(assets.length, 10);
  const asset = assets.find((row) => row.payload.name === batch + "-0.png");
  assert.ok(asset);
  assert.ok(entries.some((row) => row.id === asset.payload.entryId));
  const response = await context.request.get(origin + "/v2/life/media/" + asset.id);
  assert.ok(response.ok());
  const bytes = await response.body();
  assert.equal(bytes.length, asset.payload.size);
  assert.equal(createHash("sha256").update(bytes).digest("hex"), asset.payload.sha256);
  pass("PostgreSQL 30 memories, 12 contexts, 10 assets; R2 SHA-256 verified");
  return { asset, entry: entries.find((row) => row.id === asset.payload.entryId) };
}

async function runOcr(page, asset) {
  await page.getByRole("button", { name: "Acervo", exact: true }).click();
  await page.getByRole("button", { name: "Abrir " + asset.payload.name, exact: true }).click();
  await page.getByText("Reconhecer texto (OCR local)", { exact: true }).click();
  await page.getByRole("button", { name: "Ler imagem" }).click();
  const text = page.getByLabel("Revise o texto antes de salvar");
  await text.waitFor({ timeout: 120000 });
  assert.ok(normalize(await text.inputValue()).includes("ORQUIDEA"));
  await page.getByRole("button", { name: "Salvar texto na lembrança" }).click();
  await page.getByText(/Texto incluído na lembrança e na fila LIFE/).waitFor();
  await page.getByRole("button", { name: "Fechar galeria" }).click();
  await sync(page);
  pass("hydrated R2 image recognized locally and OCR approved");
}

async function semantic(page) {
  await page.getByRole("button", { name: "Buscar em toda a história" }).click();
  await page.getByRole("button", { name: "Ativar / retomar modelo local" }).click();
  const query = page.getByRole("textbox", { name: "Consulta semântica" });
  await query.waitFor({ timeout: 480000 });
  await query.fill("cupom demonstrativo orquidea");
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  const result = page.getByRole("button").filter({ hasText: batch }).filter({
    hasText: /Similaridade/,
  }).first();
  await result.waitFor({ timeout: 120000 });
  pass("real E5 local semantic search returned demo evidence");
}

try {
  assert.ok(process.env.JARDIM_PASSWORD);
  session = await cleanProfile();
  const login = await session.request.post(origin + "/auth/login", {
    headers: { Origin: origin },
    form: { password: process.env.JARDIM_PASSWORD },
    maxRedirects: 0,
  });
  assert.equal(login.status(), 303);
  const auth = await session.request.get(origin + "/v2/auth/session");
  assert.ok(auth.ok() && (await auth.json()).authenticated);
  pass("authenticated WebKit session");
  stage = "runtime readiness";
  await ready(session);
  pass("production Worker Neon ready");
  stage = "generate or resume demo";
  const seedPage = await openLife(session);
  const http = new Map();
  seedPage.on("response", (response) => {
    const url = new URL(response.url());
    if (url.origin !== origin) return;
    const path = url.pathname.includes("/v2/life/media/") ? "/v2/life/media" : url.pathname;
    if (!path.startsWith("/v2/cloud-sync/") && path !== "/v2/life/media") return;
    const key = response.request().method() + " " + path + " " + response.status();
    http.set(key, (http.get(key) ?? 0) + 1);
  });
  try { await seed(seedPage); }
  finally { console.log("LIFE_NETWORK_COUNTS " + JSON.stringify(Object.fromEntries(http))); }
  assert.match(batch, /^DEMO-[a-f0-9]{8}$/);
  stage = "remote verification";
  const { asset, entry } = await verifyRemote(session);
  stage = "fresh context hydration";
  fresh = await cleanProfile();
  await fresh.addCookies(await session.cookies());
  const page = await openLife(fresh);
  await sync(page);
  pass("fresh browser synchronized");
  stage = "OCR";
  const alreadyRecognized = normalize(entry.payload.narrative).includes("ORQUIDEA");
  if (!alreadyRecognized) await runOcr(page, asset);
  stage = "OCR remote CAS";
  const records = await readBatch(fresh, "life_entries", (row) => row?.id === entry.id);
  assert.equal(records.length, 1);
  if (!alreadyRecognized) assert.ok(BigInt(records[0].revision) > BigInt(entry.revision));
  assert.ok(normalize(records[0].payload.narrative).includes("ORQUIDEA"));
  pass("OCR persisted at greater PostgreSQL revision");
  stage = "semantic search";
  await semantic(page);
  console.log("LIFE_CLOUD_DEMO_E2E PASS " + batch);
} catch {
  // Do not print Playwright call logs or raw errors: they could contain private data.
  console.error("::error::LIFE_CLOUD_DEMO_E2E failed at " + stage);
  if (/^DEMO-[a-f0-9]{8}$/.test(batch)) console.log("Resume batch: " + batch);
  process.exitCode = 1;
} finally {
  if (session) {
    await session.request.post(origin + "/auth/logout", { headers: { Origin: origin } }).catch(() => undefined);
  }
  await fresh?.close();
  await session?.close();
  await Promise.all(profiles.map((directory) => rm(directory, { recursive: true, force: true })));
}
