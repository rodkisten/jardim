import assert from "node:assert/strict";
import test from "node:test";

import { GitHubPreviewInflight } from "./github-preview-inflight.ts";

function deferred() {
  let resolve;
  let reject;

  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

test("deduplicates concurrent requests", async () => {
  const pool = new GitHubPreviewInflight();
  const task = deferred();

  let calls = 0;

  const load = () => {
    calls += 1;
    return task.promise;
  };

  const first = pool.run("a", load);
  const second = pool.run("a", load);
  const third = pool.run("a", load);

  await Promise.resolve();

  assert.equal(calls, 1);

  assert.deepEqual(pool.stats(), {
    requests: 1,
    consumers: 3,
  });

  task.resolve("value");

  assert.deepEqual(await Promise.all([first, second, third]), [
    "value",
    "value",
    "value",
  ]);

  assert.equal(pool.stats().requests, 0);
});

test("isolates different request keys", async () => {
  const pool = new GitHubPreviewInflight();

  assert.deepEqual(
    await Promise.all([
      pool.run("a", async () => "A"),
      pool.run("b", async () => "B"),
    ]),
    ["A", "B"],
  );
});

test("one consumer cannot abort another", async () => {
  const pool = new GitHubPreviewInflight();
  const task = deferred();
  const controller = new AbortController();

  let transport;

  const load = (signal) => {
    transport = signal;
    return task.promise;
  };

  const first = pool.run("a", load, controller.signal);

  const second = pool.run("a", load);

  const rejected = assert.rejects(first, {
    name: "AbortError",
  });

  await Promise.resolve();

  controller.abort();

  await rejected;

  assert.equal(transport.aborted, false);
  assert.equal(pool.stats().consumers, 1);

  task.resolve("survivor");

  assert.equal(await second, "survivor");
});

test("aborts transport after last consumer leaves", async () => {
  const pool = new GitHubPreviewInflight();
  const controller = new AbortController();
  const task = deferred();

  let transport;

  const result = pool.run(
    "a",
    (signal) => {
      transport = signal;
      return task.promise;
    },
    controller.signal,
  );

  const rejected = assert.rejects(result, {
    name: "AbortError",
  });

  await Promise.resolve();

  controller.abort();

  await rejected;

  assert.equal(transport.aborted, true);
  assert.equal(pool.stats().requests, 0);

  task.resolve("ignored");
});

test("rejects already aborted consumers", async () => {
  const pool = new GitHubPreviewInflight();
  const controller = new AbortController();

  controller.abort();

  let calls = 0;

  await assert.rejects(
    pool.run(
      "a",
      async () => {
        calls += 1;
      },
      controller.signal,
    ),
    { name: "AbortError" },
  );

  assert.equal(calls, 0);
  assert.equal(pool.stats().requests, 0);
});

test("shares errors and permits retry", async () => {
  const pool = new GitHubPreviewInflight();

  const load = async () => {
    throw new Error("network");
  };

  const first = pool.run("a", load);
  const second = pool.run("a", load);

  await Promise.all([
    assert.rejects(first, /network/),
    assert.rejects(second, /network/),
  ]);

  assert.equal(pool.stats().requests, 0);

  assert.equal(await pool.run("a", async () => "retry"), "retry");
});

test("clear aborts every active consumer", async () => {
  const pool = new GitHubPreviewInflight();
  const task = deferred();

  const first = pool.run("a", () => task.promise);
  const second = pool.run("a", () => task.promise);

  const rejected = Promise.all([
    assert.rejects(first, { name: "AbortError" }),
    assert.rejects(second, { name: "AbortError" }),
  ]);

  await Promise.resolve();

  pool.clear();

  await rejected;

  assert.deepEqual(pool.stats(), {
    requests: 0,
    consumers: 0,
  });

  task.resolve("ignored");
});

test("old completion cannot remove replacement", async () => {
  const pool = new GitHubPreviewInflight();

  const old = deferred();
  const fresh = deferred();

  const first = pool.run("a", () => old.promise);

  const rejected = assert.rejects(first, {
    name: "AbortError",
  });

  await Promise.resolve();

  pool.clear();

  await rejected;

  const second = pool.run("a", () => fresh.promise);

  old.resolve("stale");

  await Promise.resolve();
  await Promise.resolve();

  assert.equal(pool.stats().requests, 1);

  fresh.resolve("fresh");

  assert.equal(await second, "fresh");
});

test("does not retain settled promises", async () => {
  const pool = new GitHubPreviewInflight();

  let calls = 0;

  const load = async () => {
    calls += 1;
    return calls;
  };

  assert.equal(await pool.run("a", load), 1);
  assert.equal(await pool.run("a", load), 2);
  assert.equal(pool.stats().requests, 0);
});

test("handles synchronous loader errors", async () => {
  const pool = new GitHubPreviewInflight();

  await assert.rejects(
    pool.run("a", () => {
      throw new Error("sync failure");
    }),
    /sync failure/,
  );

  assert.equal(pool.stats().requests, 0);
});

test("cancellation before transport starts skips loader", async () => {
  const pool = new GitHubPreviewInflight();
  const controller = new AbortController();

  let calls = 0;

  const result = pool.run(
    "a",
    async () => {
      calls += 1;
    },
    controller.signal,
  );

  const rejected = assert.rejects(result, {
    name: "AbortError",
  });

  controller.abort();

  await rejected;
  await Promise.resolve();

  assert.equal(calls, 0);
});

test("clear is safe when repeated", () => {
  const pool = new GitHubPreviewInflight();

  pool.clear();
  pool.clear();

  assert.deepEqual(pool.stats(), {
    requests: 0,
    consumers: 0,
  });
});
