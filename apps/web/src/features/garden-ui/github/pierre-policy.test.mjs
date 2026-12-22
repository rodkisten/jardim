import assert from "node:assert/strict";
import { test } from "node:test";

import {
  resolvePierrePoolSize,
  shouldUsePierreWorkers,
  shouldVirtualizePierrePatch,
} from "./pierre-policy.ts";

test("bounds worker concurrency", () => {
  for (const [cores, expected] of [
    [undefined, 1],
    [NaN, 1],
    [0, 1],
    [1, 1],
    [2, 1],
    [4, 2],
    [6, 3],
    [16, 3],
  ]) {
    assert.equal(resolvePierrePoolSize(cores), expected);
  }
});

test("small patches do not initialize workers", () => {
  assert.equal(shouldUsePierreWorkers(""), false);
  assert.equal(shouldUsePierreWorkers("x".repeat(8192)), false);
  assert.equal(shouldUsePierreWorkers("x".repeat(8193)), true);
});

test("virtualization threshold is independent", () => {
  const patch = (lines) =>
    Array.from({ length: lines }, () => "+const x = 1;").join("\n");

  assert.equal(shouldVirtualizePierrePatch(patch(499)), false);

  assert.equal(shouldVirtualizePierrePatch(patch(500)), true);
});
