import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import {
  optimizeWorkerSourcemaps,
  stripSourcesContent,
} from "./optimize-worker-sourcemaps.mjs";

const fixture = {
  version: 3,
  file: "worker.js",
  sources: ["src/worker.ts"],
  sourcesContent: ["export default {};"],
  names: ["worker"],
  mappings: "AAAA",
  debug_id: "fixture-debug-id",
  x_google_ignoreList: [0],
};

test("preserves mappings and debug identifiers", () => {
  const result = stripSourcesContent(fixture);

  assert.equal(result.mappings, fixture.mappings);
  assert.equal(result.debug_id, fixture.debug_id);
  assert.deepEqual(result.sources, fixture.sources);
  assert.deepEqual(result.names, fixture.names);
  assert.deepEqual(result.x_google_ignoreList, fixture.x_google_ignoreList);
  assert.equal("sourcesContent" in result, false);
  assert.ok(fixture.sourcesContent);
});

test("supports indexed sourcemaps", () => {
  const result = stripSourcesContent({
    version: 3,
    sections: [
      {
        offset: { line: 0, column: 0 },
        map: fixture,
      },
    ],
  });

  assert.equal("sourcesContent" in result.sections[0].map, false);

  assert.equal(result.sections[0].map.debug_id, fixture.debug_id);
});

test("rejects unsupported map versions", () => {
  assert.throws(() => stripSourcesContent({ version: 2 }));
});

test("budget failure preserves original artifacts", () => {
  const directory = mkdtempSync(join(tmpdir(), "jardim-maps-"));

  try {
    const path = join(directory, "worker.js.map");
    const original = JSON.stringify(fixture);

    writeFileSync(path, original);

    assert.throws(() =>
      optimizeWorkerSourcemaps(directory, {
        budget: 1,
      }),
    );

    assert.equal(readFileSync(path, "utf8"), original);
  } finally {
    rmSync(directory, {
      recursive: true,
      force: true,
    });
  }
});

test("dry run preserves complete source content", () => {
  const directory = mkdtempSync(join(tmpdir(), "jardim-maps-"));

  try {
    const path = join(directory, "worker.js.map");
    const original = JSON.stringify(fixture);

    writeFileSync(path, original);

    optimizeWorkerSourcemaps(directory, {
      dryRun: true,
    });

    assert.equal(readFileSync(path, "utf8"), original);
  } finally {
    rmSync(directory, {
      recursive: true,
      force: true,
    });
  }
});

test("optimizes maps without modifying worker code", () => {
  const directory = mkdtempSync(join(tmpdir(), "jardim-maps-"));

  try {
    const path = join(directory, "worker.js.map");
    const worker = join(directory, "worker.js");

    writeFileSync(worker, "export default {};");
    writeFileSync(
      path,
      JSON.stringify({
        ...fixture,
        sourcesContent: [
          Array.from(
            { length: 2000 },
            (_, i) => `const variable${i} = ${i};`,
          ).join("\n"),
        ],
      }),
    );

    const result = optimizeWorkerSourcemaps(directory);

    assert.ok(result.savings > 0);

    const map = JSON.parse(readFileSync(path, "utf8"));

    assert.equal(map.debug_id, fixture.debug_id);
    assert.equal(map.mappings, fixture.mappings);
    assert.equal("sourcesContent" in map, false);

    assert.equal(readFileSync(worker, "utf8"), "export default {};");
  } finally {
    rmSync(directory, {
      recursive: true,
      force: true,
    });
  }
});
