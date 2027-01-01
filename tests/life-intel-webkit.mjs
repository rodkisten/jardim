import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { webkit } = require(
  process.env.LIFE_BROWSER + "/node_modules/playwright",
);
const [entry, worker] = await Promise.all([
  readFile(process.env.LIFE_INTEL_ENTRY),
  readFile(process.env.LIFE_INTEL_WORKER),
]);
const server = createServer((request, response) => {
  if (request.url === "/entry.js" || request.url === "/search-worker.js") {
    response.setHeader("Content-Type", "application/javascript");
    response.end(request.url === "/entry.js" ? entry : worker);
    return;
  }
  response.setHeader("Content-Type", "text/html");
  response.end('<script src="/entry.js"></script>');
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
let browser;
try {
  browser = await webkit.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const origin = "http://127.0.0.1:" + server.address().port;
  const external = [];
  await page.route("**/*", (route) => {
    if (
      route
        .request()
        .url()
        .startsWith(origin + "/")
    )
      return route.continue();
    external.push(route.request().url());
    return route.abort();
  });
  await page.goto(origin);
  const result = await page.evaluate(() => window.LifeIntel.run());
  assert.deepEqual(result, {
    initial: 1,
    isolated: 0,
    stale: true,
    removed: 0,
    restored: 1,
    closed: true,
    hybrid: "synthetic-hybrid",
    hybridEvidence: "Viagem",
    hybridRemoved: 0,
    artifacts: {
      initial: false,
      realBlocked: true,
      expandedQueries: 28,
      expandedBlocked: true,
      bytes: 10,
      cached: true,
      pass: true,
      activation: "blocked",
      revoked: 0,
    },
    runtime: {
      initial: "disabled",
      wasm: true,
      first: 1,
      cached: true,
      revoked: "disabled",
      entries: 0,
    },
  });
  assert.equal(external.length, 0);
  console.log("LIFE_INTEL_WEBKIT PASS " + JSON.stringify(result));
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
}
