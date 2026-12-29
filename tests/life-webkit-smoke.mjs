import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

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
let browser;
try {
  browser = await webkit.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const url = "http://127.0.0.1:" + server.address().port;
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
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
}
