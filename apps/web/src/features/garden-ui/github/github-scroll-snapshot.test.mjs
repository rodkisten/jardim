import assert from "node:assert/strict";
import test from "node:test";

import { clampScrollPosition } from "./github-scroll-snapshot.ts";

test("preserves a valid scroll position", () => {
  assert.equal(clampScrollPosition(420, 1000), 420);
});

test("clamps negative positions", () => {
  assert.equal(clampScrollPosition(-50, 1000), 0);
});

test("clamps positions after content shrinks", () => {
  assert.equal(clampScrollPosition(900, 300), 300);
});

test("handles content smaller than viewport", () => {
  assert.equal(clampScrollPosition(100, -50), 0);
});

test("rejects invalid positions", () => {
  for (const value of [NaN, Infinity, -Infinity]) {
    assert.equal(clampScrollPosition(value, 1000), 0);
  }
});

test("rejects invalid scroll bounds", () => {
  assert.equal(clampScrollPosition(100, NaN), 0);
  assert.equal(clampScrollPosition(100, Infinity), 0);
});

test("preserves fractional positions", () => {
  assert.equal(clampScrollPosition(42.5, 100), 42.5);
});
