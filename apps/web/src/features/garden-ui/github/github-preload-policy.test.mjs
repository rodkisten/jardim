import assert from "node:assert/strict";
import test from "node:test";

import {
  isImmutableCommit,
  preloadBudget,
  isPreloadCandidate,
  neighborCandidates,
} from "./github-preload-policy.ts";

import {
  recordPreviewMetric,
  getGitHubPreviewMetrics,
  rememberPrefetched,
  consumePrefetched,
  resetGitHubPreviewMetrics,
} from "./github-preview-metrics.ts";

const env = {
  online: true,
  visible: true,
};

const file = (filename, additions = 10) => ({
  filename,
  additions,
  deletions: 0,
});

const files = [file("a.ts"), file("b.ts"), file("c.ts"), file("d.ts")];

const commit = "https://github.com/rodkisten/jardim/commit/" + "a".repeat(40);

test("allows immutable full commit SHA", () => {
  assert.equal(isImmutableCommit(commit, "commit"), true);
});

test("rejects mutable references", () => {
  assert.equal(isImmutableCommit(commit.slice(0, -33), "commit"), false);

  assert.equal(isImmutableCommit(commit, "pull"), false);
});

test("rejects untrusted host and protocol", () => {
  assert.equal(
    isImmutableCommit(commit.replace("github.com", "example.com"), "commit"),
    false,
  );

  assert.equal(
    isImmutableCommit(commit.replace("https:", "http:"), "commit"),
    false,
  );
});

test("disables preload while offline", () => {
  assert.equal(preloadBudget({ ...env, online: false }), 0);
});

test("disables preload in hidden tabs", () => {
  assert.equal(preloadBudget({ ...env, visible: false }), 0);
});

test("respects data saver", () => {
  assert.equal(
    preloadBudget({
      ...env,
      connection: { saveData: true },
    }),
    0,
  );
});

test("disables preload on 2G", () => {
  assert.equal(
    preloadBudget({
      ...env,
      connection: { effectiveType: "2g" },
    }),
    0,
  );
});

test("uses conservative budget on 3G", () => {
  assert.equal(
    preloadBudget({
      ...env,
      connection: { effectiveType: "3g" },
    }),
    1,
  );
});

test("uses conservative fallback without network API", () => {
  assert.equal(preloadBudget(env), 1);
});

test("allows two neighbors on fast networks", () => {
  assert.equal(
    preloadBudget({
      ...env,
      connection: {
        effectiveType: "4g",
        downlink: 10,
        rtt: 50,
      },
    }),
    2,
  );
});

test("rejects expensive and generated files", () => {
  for (const candidate of [
    file("pnpm-lock.yaml"),
    file("package-lock.json"),
    file("dist/app.js"),
    file("app.min.js"),
    file("app.js.map"),
    file("large.ts", 501),
    file("empty.ts", 0),
  ]) {
    assert.equal(isPreloadCandidate(candidate), false);
  }
});

test("prioritizes forward navigation", () => {
  assert.deepEqual(neighborCandidates(files, 1, 1, 2), [files[2], files[0]]);
});

test("prioritizes backward navigation", () => {
  assert.deepEqual(neighborCandidates(files, 1, -1, 2), [files[0], files[2]]);
});

test("respects candidate budget", () => {
  assert.deepEqual(neighborCandidates(files, 1, 1, 1), [files[2]]);
});

test("handles boundary and invalid indexes", () => {
  assert.deepEqual(neighborCandidates(files, 0, -1, 2), [files[1]]);

  assert.deepEqual(neighborCandidates(files, -1, 1, 2), []);

  assert.deepEqual(neighborCandidates(files, 100, 1, 2), []);
});

test("metrics compute foreground cache hit rate", () => {
  resetGitHubPreviewMetrics();

  recordPreviewMetric("hits", 3);
  recordPreviewMetric("misses", 1);

  assert.equal(getGitHubPreviewMetrics().hitRate, 0.75);
});

test("prefetched keys are consumed only once", () => {
  resetGitHubPreviewMetrics();

  rememberPrefetched("a");

  consumePrefetched("a");
  consumePrefetched("a");

  assert.equal(getGitHubPreviewMetrics().preloadConsumed, 1);
});

test("metrics retain bounded prefetch identities", () => {
  resetGitHubPreviewMetrics();

  for (let i = 0; i < 200; i += 1) {
    rememberPrefetched(String(i));
  }

  assert.equal(getGitHubPreviewMetrics().pendingPrefetchedKeys, 128);
});

test("metrics reset clears counters and identities", () => {
  recordPreviewMetric("hits");
  rememberPrefetched("a");

  resetGitHubPreviewMetrics();

  const stats = getGitHubPreviewMetrics();

  assert.equal(stats.hits, 0);
  assert.equal(stats.hitRate, 0);
  assert.equal(stats.pendingPrefetchedKeys, 0);
});
