import assert from "node:assert/strict";
import test from "node:test";

import { GitHubPreviewCache } from "./github-preview-cache.ts";

import {
  githubPreviewCacheKey,
  githubPreviewCacheTtl,
  isCacheableGitHubPreview,
} from "./github-preview-cache-policy.ts";

function createCache(options = {}) {
  return new GitHubPreviewCache({
    maxBytes: 4096,
    maxEntries: 4,
    ...options,
  });
}

const target = {
  kind: "commit",
  url: "https://github.com/rodkisten/jardim/commit/" + "a".repeat(40),
};

test("returns undefined for cache misses", () => {
  assert.equal(createCache().get("missing"), undefined);
});

test("stores and retrieves successful values", () => {
  const cache = createCache();
  const value = { patch: "hello" };

  assert.equal(cache.set("a", value, 1000), true);
  assert.deepEqual(cache.get("a"), value);
});

test("expires entries at the TTL boundary", () => {
  let now = 0;

  const cache = createCache({
    now: () => now,
  });

  cache.set("a", "value", 100);

  now = 99;
  assert.equal(cache.get("a"), "value");

  now = 100;
  assert.equal(cache.get("a"), undefined);
  assert.equal(cache.stats().bytes, 0);
});

test("reads refresh LRU eviction order", () => {
  const cache = createCache({
    maxEntries: 2,
  });

  cache.set("a", "A", 1000);
  cache.set("b", "B", 1000);
  cache.get("a");
  cache.set("c", "C", 1000);

  assert.equal(cache.get("a"), "A");
  assert.equal(cache.get("b"), undefined);
  assert.equal(cache.get("c"), "C");
});

test("enforces estimated byte budget", () => {
  const cache = createCache({
    maxBytes: 100,
  });

  cache.set("a", "a".repeat(30), 1000);
  cache.set("b", "b".repeat(30), 1000);

  assert.equal(cache.get("a"), undefined);
  assert.equal(cache.stats().entries, 1);
  assert.ok(cache.stats().bytes <= 100);
});

test("rejects oversized entries", () => {
  const cache = createCache({
    maxBytes: 100,
  });

  assert.equal(cache.set("large", "x".repeat(100), 1000), false);

  assert.equal(cache.stats().entries, 0);
});

test("replacement does not double count bytes", () => {
  const cache = createCache();

  cache.set("a", "value", 1000);

  const bytes = cache.stats().bytes;

  cache.set("a", "value", 1000);

  assert.equal(cache.stats().bytes, bytes);
  assert.equal(cache.stats().entries, 1);
});

test("delete updates byte accounting", () => {
  const cache = createCache();

  cache.set("a", "value", 1000);

  assert.equal(cache.delete("a"), true);
  assert.equal(cache.delete("a"), false);
  assert.equal(cache.stats().bytes, 0);
});

test("clear releases all entries", () => {
  const cache = createCache();

  cache.set("a", "value", 1000);
  cache.set("b", "value", 1000);
  cache.clear();

  assert.equal(cache.stats().entries, 0);
  assert.equal(cache.stats().bytes, 0);
});

test("rejects invalid TTL", () => {
  const cache = createCache();

  for (const ttl of [0, -1, NaN, Infinity]) {
    assert.equal(cache.set("a", "value", ttl), false);
  }
});

test("prunes expired entries before eviction", () => {
  let now = 0;

  const cache = createCache({
    now: () => now,
    maxEntries: 2,
  });

  cache.set("a", "A", 1000);
  cache.set("b", "B", 10);

  now = 11;

  cache.set("c", "C", 1000);

  assert.equal(cache.get("a"), "A");
  assert.equal(cache.get("b"), undefined);
  assert.equal(cache.get("c"), "C");
});

test("parameter ordering does not affect cache key", () => {
  assert.equal(
    githubPreviewCacheKey(target, {
      mode: "patch",
      page: "1",
    }),
    githubPreviewCacheKey(target, {
      page: "1",
      mode: "patch",
    }),
  );
});

test("isolates before and after revisions", () => {
  assert.notEqual(
    githubPreviewCacheKey(target, {
      mode: "content",
      side: "before",
    }),
    githubPreviewCacheKey(target, {
      mode: "content",
      side: "after",
    }),
  );
});

test("isolates repository and commit identities", () => {
  const params = { mode: "files" };

  assert.notEqual(
    githubPreviewCacheKey(target, params),
    githubPreviewCacheKey(
      { ...target, url: target.url.replace("jardim", "orb") },
      params,
    ),
  );

  assert.notEqual(
    githubPreviewCacheKey(target, params),
    githubPreviewCacheKey(
      {
        ...target,
        url: target.url.replace(/a{40}$/, "b".repeat(40)),
      },
      params,
    ),
  );
});

test("full commit SHA receives immutable TTL", () => {
  assert.equal(githubPreviewCacheTtl(target), 30 * 60 * 1000);
});

test("short commit and pull receive mutable TTL", () => {
  assert.equal(
    githubPreviewCacheTtl({
      ...target,
      url: target.url.slice(0, -33),
    }),
    30_000,
  );

  assert.equal(
    githubPreviewCacheTtl({
      kind: "pull",
      url: "https://github.com/rodkisten/jardim/pull/1",
    }),
    30_000,
  );
});

test("does not cache unavailable revisions or errors", () => {
  for (const value of [
    null,
    undefined,
    { status: "absent" },
    { status: "unsupported" },
    { status: "revision_unavailable" },
    { error: "rate limited" },
  ]) {
    assert.equal(isCacheableGitHubPreview(value), false);
  }
});

test("caches successful content, patches and file pages", () => {
  for (const value of [
    { status: "ok", contents: "source" },
    { patch: "diff", truncated: false },
    { files: [], hasMore: false },
  ]) {
    assert.equal(isCacheableGitHubPreview(value), true);
  }
});
