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
const batch = "DEMO-ad3a2335";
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

const keywords = ["FAROL AZUL", "ASTRONOMIA", "MONTANHA NEVADA", "AQUARELA", "MANJERICAO", "VIOLONCELO"];

async function settings(page) {
  await page.getByRole("button", { name: "Privacidade e recuperação" }).click();
}
async function enrich(page) {
  for (let attempt = 0; attempt < 30; attempt++) {
    await settings(page);
    if (await page.getByRole("button", { name: "Enriquecer lote com 6 documentos" }).count()) break;
    await new Promise((resolve) => setTimeout(resolve, 10000));
    await page.reload({ waitUntil: "domcontentloaded" });
  }
  const panel = page.locator("section").filter({ has: page.getByRole("heading", { name: "Acervo de demonstração" }) }).last();
  await panel.getByLabel("Retomar lote existente").fill(batch);
  page.once("dialog", (dialog) => dialog.accept());
  await panel.getByRole("button", { name: "Enriquecer lote com 6 documentos" }).click();
  await panel.getByText(/Documentos confirmados pelo banco remoto/).waitFor({ timeout: 240000 });
  await panel.getByText("6/6 registros confirmados pelo servidor").waitFor();
  pass("six documents confirmed through LIFE sync");
}
async function remote(context) {
  const entries = await readBatch(context, "life_entries", (row) => row?.title?.startsWith(batch + " · "));
  const contexts = await readBatch(context, "life_contexts", (row) => row?.name?.endsWith(" " + batch));
  const assets = await readBatch(context, "life_assets", (row) => row?.name?.startsWith(batch + "-"));
  assert.equal(entries.length, 30);
  assert.equal(contexts.length, 12);
  assert.equal(assets.length, 16);
  assert.equal(new Set(assets.map((row) => row.payload.name)).size, 16);
  for (const asset of assets) {
    assert.ok(entries.some((entry) => entry.id === asset.payload.entryId));
    const response = await context.request.get(origin + "/v2/life/media/" + asset.id);
    assert.ok(response.ok());
    const bytes = await response.body();
    assert.equal(bytes.length, asset.payload.size);
    assert.equal(createHash("sha256").update(bytes).digest("hex"), asset.payload.sha256);
  }
  pass("PostgreSQL 30 memories, 12 contexts, 16 distinct assets; 16 R2 SHA-256 verified");
  return { entries, documents: keywords.map((keyword, index) => {
    const asset = assets.find((row) => row.payload.name === batch + "-" + (100 + index) + ".png");
    assert.ok(asset);
    const entry = entries.find((row) => row.id === asset.payload.entryId);
    assert.ok(entry);
    return { asset, entry, keyword };
  }) };
}
async function batchOcr(page, documents) {
  await settings(page);
  const panel = page.locator("section").filter({ has: page.getByRole("heading", { name: "OCR em massa local" }) }).last();
  await panel.getByLabel("Lote OCR (opcional)").fill(batch);
  await panel.getByLabel("Nome do arquivo (opcional)").fill("-10");
  const pending = documents.filter(({entry, keyword}) => !normalize(entry.payload.narrative).includes(keyword));
  if (pending.length) {
    await panel.getByRole("button", { name: "Processar próximas imagens" }).click();
    await panel.getByText(/^Lendo DEMO-/).waitFor();
    await panel.getByRole("button", { name: "Cancelar OCR" }).click();
    await panel.getByText(/Fila cancelada/).waitFor({timeout: 120000});
    for (const button of await panel.getByRole("button", {name: "Ignorar", exact: true}).all()) await button.click();
    await panel.getByRole("button", { name: "Repetir não aprovadas" }).click();
    pass("bulk OCR cancellation and restart verified");
    await panel.getByRole("button", { name: "Processar próximas imagens" }).click();
    await panel.getByText("Leitura concluída. Revise e aprove os textos.", { exact: true }).waitFor({ timeout: 660000 });
    for (const {asset, keyword} of pending) {
      const draft = panel.locator("article").filter({ hasText: asset.payload.name });
      const input = draft.getByLabel("Texto OCR " + asset.payload.name);
      assert.ok(normalize(await input.inputValue()).includes(keyword));
      await draft.getByRole("button", {name: "Aprovar texto"}).click();
      await draft.getByText("Aprovado", { exact: true }).waitFor();
    }
  }
  await panel.getByRole("button", { name: "Repetir não aprovadas" }).click();
  await panel.getByRole("button", { name: "Processar próximas imagens" }).click();
  await panel.getByText("Nenhuma imagem pendente neste filtro.", { exact: true }).waitFor();
  pass("real bulk OCR and incremental skip verified: " + pending.length + " newly approved");
  await page.getByRole("button", { name: "Voltar", exact: true }).click();
  await sync(page);
}
async function search(page, title) {
  await page.getByRole("button", { name: "Buscar em toda a história" }).click();
  await page.getByRole("button", { name: "Por palavras" }).click();
  await page.getByLabel("Buscar lembranças").fill("AQUARELA");
  await page.getByRole("button").filter({hasText: title}).first().waitFor({timeout: 60000});
  pass("lexical search found approved OCR document");
  await page.getByRole("button", { name: "Por significado" }).click();
  await page.getByRole("button", { name: "Ativar / retomar modelo local" }).click();
  const query = page.getByRole("textbox", { name: "Consulta semântica" });
  await query.waitFor({ timeout: 480000 });
  await query.fill("exposição de pintura aquarela na galeria de arte");
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  await page.getByRole("button").filter({hasText: title}).filter({hasText: /Similaridade/}).first().waitFor({timeout: 120000});
  pass("real E5 semantic search returned approved OCR memory");
}

try {
  assert.ok(process.env.JARDIM_PASSWORD);
  session = await cleanProfile();
  const login = await session.request.post(origin + "/auth/login", {
    headers: { Origin: origin }, form: { password: process.env.JARDIM_PASSWORD }, maxRedirects: 0,
  });
  assert.equal(login.status(), 303);
  await ready(session);
  stage = "enrichment";
  const page = await openLife(session);
  await enrich(page);
  stage = "remote documents";
  const before = await remote(session);
  stage = "fresh hydration and OCR";
  fresh = await cleanProfile();
  await fresh.addCookies(await session.cookies());
  const hydrated = await openLife(fresh);
  await sync(hydrated);
  await batchOcr(hydrated, before.documents);
  stage = "remote OCR CAS";
  const after = await remote(fresh);
  for (const {entry, keyword} of after.documents) {
    const prior = before.documents.find((item) => item.entry.id === entry.id).entry;
    assert.ok(normalize(entry.payload.narrative).includes(keyword));
    if (!normalize(prior.payload.narrative).includes(keyword)) assert.ok(BigInt(entry.revision) > BigInt(prior.revision));
  }
  pass("six approved OCR documents persisted in PostgreSQL");
  stage = "search";
  await search(hydrated, after.documents[3].entry.payload.title);
  console.log("LIFE_BULK_OCR_E2E PASS " + batch);
} catch {
  console.error("::error::LIFE_BULK_OCR_E2E failed at " + stage);
  process.exitCode = 1;
} finally {
  if (session) await session.request.post(origin + "/auth/logout", { headers: { Origin: origin } }).catch(() => undefined);
  await fresh?.close();
  await session?.close();
  await Promise.all(profiles.map((directory) => rm(directory, { recursive: true, force: true })));
}
