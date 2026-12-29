import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const require = createRequire(import.meta.url);
const { webkit } = require(process.env.LIFE_BROWSER + "/node_modules/playwright");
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
    await LifeStore.saveEntry({
      id: "c983bdfa-09b7-4f65-a7c8-5db5d83487ae",
      kind: "seed",
      original: "Synthetic memory",
      title: "",
      narrative: "",
      temporal: { precision: "unknown", value: "", end: "", approximate: false },
      createdAt: now,
      updatedAt: now,
    });
  });
  await page.reload();
  assert.equal(await page.evaluate(() => LifeStore.lifeDB().entries.count()), 1);
  console.log("PASS: WebKit IndexedDB persistence after reload");
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
}
