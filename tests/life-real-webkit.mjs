// One integration smoke: genuine weights, tokenizer, browser WASM and embeddings.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { resolve, extname } from "node:path";
import { createRequire } from "node:module";
import { build } from "vite";

const browserRequire = createRequire(process.env.LIFE_BROWSER + "/package.json");
const { webkit } = browserRequire("playwright");
const source = await mkdtemp(resolve("apps/web/.life-real-smoke-"));
const out = resolve(source, "dist");
const types = { ".html": "text/html", ".js": "application/javascript", ".mjs": "application/javascript", ".wasm": "application/wasm" };
let server;
let browser;
try {
  await writeFile(resolve(source, "index.html"), '<script type="module" src="./entry.ts"></script>');
  await writeFile(resolve(source, "entry.ts"), `import {wrap} from "comlink";
  import {clearSemanticCache, vectorCacheCount} from "../src/features/life/intelligence/real-vector-cache";
  import {modelCacheCount} from "../src/features/life/intelligence/real-model-download";
  function session() {
    const worker = new Worker(new URL("../src/features/life/intelligence/real-search.worker.ts", import.meta.url), {type:"module"});
    return {worker, remote:wrap(worker)};
  }
  window.runReal = async () => {
    const entry = (id, title) => ({ id, kind:"event", title, original:"", narrative:"", temporal:{precision:"unknown",value:"",end:"",approximate:false} });
    const first = "00000000-0000-4000-8000-000000000001";
    const second = "00000000-0000-4000-8000-000000000002";
    const third = "00000000-0000-4000-8000-000000000003";
    const person = "00000000-0000-4000-8000-000000000004";
    const chapter = "00000000-0000-4000-8000-000000000005";
    const original = "Viagem de avião para Lisboa com Ana durante o verão";
    const snapshot = {entries:[{...entry(first,"Viagem de avião para Lisboa"),kind:"seed",original},entry(second,"Cultivo de tomates no jardim"),{...entry(third,"Viagem de avião para Lisboa em Portugal"),original,contextIds:[person,chapter]}],contexts:[{id:person,name:"Ana"},{id:chapter,name:"Viagens"}]};
    const a = session();
    let initial, report;
    try {
      console.log('W8 first load');
      await a.remote.load();
      console.log('W8 first index');
      initial = await a.remote.index(snapshot);
      report = await a.remote.search("flight to Portugal");
    } finally { a.worker.terminate(); }
    const b = session();
    let loaded, resumed, changed, after, related, excluded, idle, afterRelated, organized;
    try {
      related = await b.remote.discover(snapshot, [first]);
      excluded = await b.remote.discover(snapshot, [first], [third]);
      organized = await b.remote.organize(snapshot, first);
      idle = await b.remote.status();
      console.log('W8 second load');
      loaded = await b.remote.load();
      console.log('W8 second index', loaded.cachedBytes);
      resumed = await b.remote.index(snapshot);
      changed = await b.remote.index({entries:[entry(first,"Viagem de avião para Porto")],contexts:[]});
      after = await b.remote.search("flight to Portugal");
      afterRelated = await b.remote.discover({entries:[entry(first,"Viagem de avião para Porto")],contexts:[]}, [first]);
    } finally { b.worker.terminate(); }
    await clearSemanticCache();
    return {initial, report, loaded, resumed, changed, after, related, excluded, idle, afterRelated, organized, remaining:await vectorCacheCount(), modelCached:(await modelCacheCount()) > 0};
  };`);
  await build({ configFile: false, root: source, logLevel: "warn", worker: {format:"es"}, build:{outDir:out} });
  server = createServer(async (request, response) => {
    try {
      const path = resolve(out, "." + (request.url === "/" ? "/index.html" : request.url));
      if (!path.startsWith(out + "/")) throw new Error("invalid path");
      response.setHeader("Content-Type", types[extname(path)] ?? "application/octet-stream");
      response.end(await readFile(path));
    } catch {
      response.statusCode = 404;
      response.end();
    }
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  browser = await webkit.launch();
  const page = await browser.newPage();
  page.on('console', (message) => console.log('WebKit:', message.text()));
  await page.goto("http://127.0.0.1:" + server.address().port);
  await page.waitForFunction(() => typeof window.runReal === "function");
  const result = await page.evaluate(() => window.runReal());
  const {initial, report, loaded, resumed, changed, after, related, excluded, idle, afterRelated, organized, remaining, modelCached} = result;
  assert.equal(report.indexed, 3);
  assert.ok(report.hits.some((hit) => hit.id === "00000000-0000-4000-8000-000000000001" && Number.isFinite(hit.similarity)));
  assert.equal(initial.generated, 3);
  assert.equal(initial.stored, 3);
  assert.equal(related.state, "ready");
  assert.equal(related.hits[0]?.id, "00000000-0000-4000-8000-000000000003");
  assert.equal(related.hits[0]?.source.entryId, "00000000-0000-4000-8000-000000000001");
  assert.ok(excluded.hits.every((hit) => hit.id !== "00000000-0000-4000-8000-000000000003"));
  assert.ok(organized.organization.contexts.some(item => item.reason === "mention" && item.supports.length));
  assert.ok(organized.organization.contexts.some(item => item.reason === "neighbor" && item.supports.length));
  assert.ok(organized.organization.duplicates.some(item => item.reason === "same-original"));
  assert.ok(organized.organization.themes.length > 0);
  console.log("LIFE ORGANIZATION PASS", JSON.stringify({contexts:organized.organization.contexts.length,duplicates:organized.organization.duplicates.length,themes:organized.organization.themes.length}));
  assert.equal(idle.phase, "idle");
  assert.equal(idle.loadedBytes, 0);
  assert.equal(afterRelated.hits.length, 0);
  assert.equal(loaded.cachedBytes, loaded.modelBytes);
  assert.equal(resumed.reused, 3);
  assert.equal(resumed.generated, 0);
  assert.equal(changed.generated, 1);
  assert.equal(changed.stored, 1);
  assert.ok(after.hits.every((hit) => hit.id !== "00000000-0000-4000-8000-000000000002"));
  assert.equal(remaining, 0);
  assert.equal(modelCached, false);
  console.log("LIFE REAL SEMANTIC DISCOVERY PASS", JSON.stringify({score:related.hits[0].score, compared:related.compared, excluded:excluded.hits.length, modelLoaded:idle.loadedBytes, afterDeletion:afterRelated.hits.length}));
  console.log("LIFE REAL PERSISTENT EMBEDDING PASS", JSON.stringify({similarity:report.hits[0].similarity, initial:initial.generated, cachedBytes:loaded.cachedBytes, reused:resumed.reused, regenerated:changed.generated, remaining, modelCached}));
} finally {
  await browser?.close();
  if (server) await new Promise((done) => server.close(done));
  await rm(source, {recursive:true, force:true});
}
