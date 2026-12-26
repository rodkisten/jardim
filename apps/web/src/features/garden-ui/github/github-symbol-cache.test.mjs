import test from "node:test";
import assert from "node:assert/strict";

import { SymbolCache } from "./github-symbol-cache.ts";
import {
  estimateSymbolBytes,
  supportsSymbolSource,
  symbolCacheKey,
} from "./github-symbol-policy.ts";

test("cache returns stored result", () => {
  const cache = new SymbolCache(2, 100);
  cache.set("a", "result", 10);
  assert.equal(cache.get("a"), "result");
});

test("cache evicts least recently used entry", () => {
  const cache = new SymbolCache(2, 100);
  cache.set("a", 1, 10);
  cache.set("b", 2, 10);
  cache.get("a");
  cache.set("c", 3, 10);
  assert.equal(cache.get("b"), undefined);
  assert.equal(cache.get("a"), 1);
});

test("cache enforces byte budget", () => {
  const cache = new SymbolCache(64, 20);
  cache.set("a", 1, 15);
  cache.set("b", 2, 15);
  assert.equal(cache.get("a"), undefined);
  assert.equal(cache.stats().bytes, 15);
});

test("oversized entry is not cached", () => {
  const cache = new SymbolCache(64, 10);
  cache.set("a", 1, 11);
  assert.equal(cache.stats().entries, 0);
});

test("replacement updates byte accounting", () => {
  const cache = new SymbolCache(64, 100);
  cache.set("a", 1, 10);
  cache.set("a", 2, 20);
  assert.equal(cache.stats().bytes, 20);
});

test("clear releases all cached entries", () => {
  const cache = new SymbolCache(64, 100);
  cache.set("a", 1, 10);
  cache.clear();
  assert.deepEqual(cache.stats(), { entries: 0, bytes: 0 });
});

test("invalid byte estimates are rejected", () => {
  const cache = new SymbolCache(64, 100);
  cache.set("a", 1, NaN);
  cache.set("b", 2, -1);
  assert.equal(cache.stats().entries, 0);
});

test("cache identity includes filename and source", () => {
  assert.notEqual(symbolCacheKey("a.ts", "x"), symbolCacheKey("b.ts", "x"));
  assert.notEqual(symbolCacheKey("a.ts", "x"), symbolCacheKey("a.ts", "y"));
});

test("cache estimate includes retained source", () => {
  assert.ok(estimateSymbolBytes("x".repeat(100), []) >= 200);
});

test("source budget counts UTF-8 bytes", () => {
  assert.equal(supportsSymbolSource("x".repeat(512 * 1024)), true);
  assert.equal(supportsSymbolSource("😀".repeat(200_000)), false);
});
