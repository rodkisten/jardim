import { createRequire } from "node:module";
import { createServer } from "node:http";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";

function installSyntheticMock() {
  const records = new Map();
  const files = new Map();
  let requests = 0;
  let uploads = 0;
  const nativeFetch = window.fetch;
  window.fetch = async (input, init = {}) => {
    requests++;
    const url = new URL(String(input), location.origin);
    if (url.origin !== location.origin) throw Error("External network");
    if (url.pathname === "/v2/cloud-sync/status")
      return Response.json({ configured: true, ready: true, protocol: 1 });
    if (url.pathname === "/v2/cloud-sync/pull") {
      const collection = url.searchParams.get("collection");
      return Response.json({
        records: [...records.values()].filter(
          (row) => row.collection === collection,
        ),
        nextAfterId: null,
      });
    }
    if (url.pathname === "/v2/cloud-sync/push") {
      const mutation = JSON.parse(init.body);
      const key = mutation.collection + ":" + mutation.id;
      const previous = records.get(key);
      if (Number(previous?.revision ?? 0) !== mutation.expectedRevision)
        return Response.json({}, { status: 409 });
      const record = {
        collection: mutation.collection,
        id: mutation.id,
        revision: String(mutation.expectedRevision + 1),
        payload: mutation.payload,
        deleted: mutation.deleted,
        updated_at: new Date().toISOString(),
      };
      records.set(key, record);
      return Response.json({ record });
    }
    if (url.pathname.startsWith("/v2/life/media/")) {
      if (init.method === "PUT") {
        uploads++;
        files.set(url.pathname, init.body);
        return Response.json({
          id: url.pathname.split("/")[4],
          size: init.body.size,
          type: init.headers.get("Content-Type"),
        });
      }
      const blob = files.get(url.pathname);
      return blob
        ? new Response(blob, {
            headers: { "Content-Type": blob.type },
          })
        : new Response(null, { status: 404 });
    }
    throw Error("Unexpected network path");
  };
  window.lifeSyntheticMock = {
    records,
    requests: () => requests,
    uploads: () => uploads,
    restore: () => {
      window.fetch = nativeFetch;
      delete window.lifeSyntheticMock;
    },
  };
}

const require = createRequire(import.meta.url);
const { webkit } = require(
  process.env.LIFE_BROWSER + "/node_modules/playwright",
);
const bundle = await readFile(process.env.LIFE_BUNDLE);
const server = createServer((req, res) => {
  if (req.url === "/store.js") {
    res.setHeader("Content-Type", "application/javascript");
    res.end(bundle);
    return;
  }
  res.setHeader("Content-Type", "text/html");
  res.end('<script src="/store.js"></script>');
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const profile = await mkdtemp(join(tmpdir(), "life-webkit-"));
let context;
try {
  context = await webkit.launchPersistentContext(profile, {
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  const url = "http://127.0.0.1:" + server.address().port;
  page.on("console", (message) => console.log(message.text()));
  await page.goto(url);
  await page.evaluate(async () => {
    const now = Date.now();
    const legacy = new LifeStore.LifeDemoDB();
    await legacy.entries.add({
      id: "c983bdfa-09b7-4f65-a7c8-5db5d83487ae",
      kind: "seed",
      original: "Synthetic memory",
      title: "",
      narrative: "",
      temporal: {
        precision: "unknown",
        value: "",
        end: "",
        approximate: false,
      },
      createdAt: now,
      updatedAt: now,
    });
    console.log("Legacy entry saved; writing Blob");
    await legacy.assets.add({
      id: "synthetic-audio",
      entryId: "c983bdfa-09b7-4f65-a7c8-5db5d83487ae",
      kind: "audio",
      name: "synthetic.wav",
      mime: "audio/wav",
      blob: new Blob(["synthetic"], { type: "audio/wav" }),
      size: 9,
      modifiedAt: now,
      createdAt: now,
    });
    legacy.close();
    console.log("Legacy Blob saved; migrating");
    await LifeStore.migrateLife();
    await LifeStore.migrateLife();
  });
  await page.reload();
  assert.equal(
    await page.evaluate(() => LifeStore.lifeDB().entries.count()),
    1,
  );
  const evidence = await page.evaluate(async () => {
    await LifeStore.migrateLife();
    const db = LifeStore.lifeDB();
    const asset = await db.assets.get("synthetic-audio");
    const legacy = new LifeStore.LifeDemoDB();
    try {
      return {
        entries: await db.entries.count(),
        assets: await db.assets.count(),
        content: await asset.blob.text(),
        legacyEntries: await legacy.entries.count(),
        legacyAssets: await legacy.assets.count(),
      };
    } finally {
      legacy.close();
    }
  });
  assert.deepEqual(evidence, {
    entries: 1,
    assets: 1,
    content: "synthetic",
    legacyEntries: 1,
    legacyAssets: 1,
  });
  console.log(
    "PASS: WebKit migration, repeated migration and legacy preservation",
  );
  const retry = await page.evaluate(async () => {
    const entryId = "c983bdfa-09b7-4f65-a7c8-5db5d83487ae";
    const id = "recording-retry";
    const first = new File(["first"], "voice.wav", { type: "audio/wav" });
    const second = new File(["second"], "voice.wav", { type: "audio/wav" });
    await LifeStore.importAssets(entryId, [first], id);
    await LifeStore.importAssets(entryId, [second], id);
    const db = LifeStore.lifeDB();
    return {
      count: await db.assets.where("entryId").equals(entryId).count(),
      content: await (await db.assets.get(id)).blob.text(),
    };
  });
  assert.deepEqual(retry, { count: 2, content: "first" });
  console.log("PASS: recording retry preserves first durable asset");
  await page.evaluate(installSyntheticMock);
  const persistence = await page.evaluate(async () => {
    const db = LifeStore.lifeDB();
    // Only synthetic IndexedDB in the isolated temporary browser profile.
    await db.entries.clear();
    await db.contexts.clear();
    await db.assets.clear();
    await db.intents.clear();
    const id = crypto.randomUUID();
    const now = Date.now();
    const entry = {
      id,
      kind: "seed",
      original: "Synthetic entry",
      title: "",
      narrative: "",
      temporal: {
        precision: "unknown",
        value: "",
        end: "",
        approximate: false,
      },
      createdAt: now,
      updatedAt: now,
    };
    const { records, requests, uploads, restore } = window.lifeSyntheticMock;
    try {
      await LifeStore.saveEntry(entry);
      const [assetId] = await LifeStore.importAssets(id, [
        new File(["fake image"], "synthetic.png", { type: "image/png" }),
      ]);
      const offline = requests() === 0 && (await db.intents.count()) === 2;
      const first = await LifeStore.syncLife();
      const delivered = first.pending === 0 && uploads() === 1;
      const key = "life_entries:" + id;
      const record = records.get(key);
      records.set(key, {
        ...record,
        revision: "2",
        payload: { ...record.payload, title: "Remote update" },
      });
      await LifeStore.syncLife();
      const hydrated = (await db.entries.get(id)).title === "Remote update";
      let staleEditorRejected = false;
      try {
        await LifeStore.saveEntry({ ...entry, title: "Stale edit" }, entry);
      } catch {
        staleEditorRejected = true;
      }
      await LifeStore.saveEntry({ ...entry, title: "Local edit" });
      records.set(key, {
        ...records.get(key),
        revision: "3",
        payload: { ...record.payload, title: "Concurrent update" },
      });
      const conflict = await LifeStore.syncLife();
      const preserved =
        conflict.conflicts === 1 &&
        (await db.entries.get(id)).title === "Local edit";
      await LifeStore.removeAsset(assetId);
      await LifeStore.syncLife();
      const tombstone =
        records.get("life_assets:" + assetId)?.deleted === true &&
        !(await db.assets.get(assetId));
      await LifeStore.syncLife();
      const didNotResurrect =
        !(await db.assets.get(assetId)) && uploads() === 1;
      let tamperRejected = false;
      const source = new Blob(["original"], { type: "text/plain" });
      try {
        await LifeStore.verifyLifeBlob(
          new Blob(["modified"], { type: "text/plain" }),
          {
            size: source.size,
            mime: source.type,
            sha256: await LifeStore.hashLifeBlob(source),
          },
        );
      } catch {
        tamperRejected = true;
      }
      return {
        offline,
        delivered,
        hydrated,
        preserved,
        tombstone,
        didNotResurrect,
        tamperRejected,
        staleEditorRejected,
      };
    } finally {
      restore();
    }
  });
  assert.deepEqual(persistence, {
    offline: true,
    delivered: true,
    hydrated: true,
    preserved: true,
    tombstone: true,
    didNotResurrect: true,
    tamperRejected: true,
    staleEditorRejected: true,
  });
  console.log("PASS: private LIFE journal, CAS, hydration and asset integrity");
} finally {
  await context?.close();
  await rm(profile, { recursive: true, force: true });
  await new Promise((resolve) => server.close(resolve));
}
