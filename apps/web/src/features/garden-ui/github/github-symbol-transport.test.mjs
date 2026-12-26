import test from "node:test";
import assert from "node:assert/strict";

import "./github-symbol-test-loader.mjs";

const { SymbolTransport } = await import("./github-symbol-transport.ts");

function createHarness() {
  const workers = [];

  const transport = new SymbolTransport(() => {
    const worker = {
      messages: [],
      terminated: false,
      postMessage(message) {
        this.messages.push(message);
      },
      terminate() {
        this.terminated = true;
      },
    };

    workers.push(worker);
    return worker;
  });

  return { transport, workers };
}

function respond(worker, index, symbols = []) {
  worker.onmessage({
    data: {
      id: worker.messages[index].id,
      status: "ok",
      symbols,
      durationMs: 1,
    },
  });
}

test("reuses one Worker across concurrent requests", async () => {
  const { transport, workers } = createHarness();

  try {
    const a = transport.request("a.ts", "const a = 1");
    const b = transport.request("b.ts", "const b = 2");

    assert.equal(workers.length, 1);

    respond(workers[0], 1);
    respond(workers[0], 0);

    assert.equal((await a).status, "ok");
    assert.equal((await b).status, "ok");
  } finally {
    transport.dispose();
  }
});

test("reuses Worker after a completed request", async () => {
  const { transport, workers } = createHarness();

  try {
    const a = transport.request("a.ts", "");
    respond(workers[0], 0);
    await a;

    const b = transport.request("b.ts", "");
    assert.equal(workers.length, 1);

    respond(workers[0], 1);
    await b;
  } finally {
    transport.dispose();
  }
});

test("Worker failure rejects pending requests", async () => {
  const { transport, workers } = createHarness();

  const a = transport.request("a.ts", "");
  const b = transport.request("b.ts", "");

  const rejected = Promise.all([assert.rejects(a), assert.rejects(b)]);

  workers[0].onerror();
  await rejected;

  assert.equal(workers[0].terminated, true);
});

test("recovers with a new Worker after failure", async () => {
  const { transport, workers } = createHarness();

  try {
    const a = transport.request("a.ts", "");
    const rejected = assert.rejects(a);

    workers[0].onerror();
    await rejected;

    const b = transport.request("b.ts", "");
    assert.equal(workers.length, 2);

    respond(workers[1], 0);
    assert.equal((await b).status, "ok");
  } finally {
    transport.dispose();
  }
});

test("rejects malformed Worker responses", async () => {
  const { transport, workers } = createHarness();

  const request = transport.request("a.ts", "");
  const rejected = assert.rejects(request);

  workers[0].onmessage({ data: null });
  await rejected;

  assert.equal(workers[0].terminated, true);
});

test("dispose rejects outstanding requests", async () => {
  const { transport, workers } = createHarness();

  const request = transport.request("a.ts", "");
  const rejected = assert.rejects(request);

  transport.dispose();
  await rejected;

  assert.equal(workers[0].terminated, true);
});

test("ignores messages from a disposed Worker", async () => {
  const { transport, workers } = createHarness();

  try {
    const a = transport.request("a.ts", "");
    const rejected = assert.rejects(a);

    transport.dispose();
    await rejected;

    const b = transport.request("b.ts", "");

    respond(workers[0], 0);
    respond(workers[1], 0);

    assert.equal((await b).status, "ok");
  } finally {
    transport.dispose();
  }
});

test("enforces bounded pending requests", async () => {
  const { transport, workers } = createHarness();

  try {
    const requests = Array.from({ length: 16 }, (_, index) =>
      transport.request(`${index}.ts`, ""),
    );

    await assert.rejects(transport.request("overflow.ts", ""), /Fila/);

    requests.forEach((_, index) => {
      respond(workers[0], index);
    });

    await Promise.all(requests);
  } finally {
    transport.dispose();
  }
});
