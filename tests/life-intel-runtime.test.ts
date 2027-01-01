import { describe, expect, it } from "vitest";
import type { Evidence } from "../apps/web/src/features/life/intelligence/foundation";
import {
  detectRuntimeCapabilities,
  runtimeBudget,
} from "../apps/web/src/features/life/intelligence/runtime-capabilities";
import { LocalModelRuntime } from "../apps/web/src/features/life/intelligence/runtime-controller";
import { AsyncSyntheticProvider } from "../apps/web/src/features/life/intelligence/runtime-provider";
import {
  RuntimeCache,
  runtimeCacheKey,
} from "../apps/web/src/features/life/intelligence/runtime-cache";
import { syntheticModel } from "../apps/web/src/features/life/intelligence/model-registry";
import { createWorkerEngine } from "../apps/web/src/features/life/intelligence/worker-engine";

const enable = {
  action: "enable",
  modelId: "life-synthetic-concepts",
  consent: "synthetic-only",
} as const;

function evidence(index = 0, text = "Viagem"): Evidence {
  return {
    entryId: "00000000-0000-4000-8000-" + String(index + 1).padStart(12, "0"),
    fingerprint: "v1:0123456789abcdef",
    source: "title",
    path: "title",
    offset: 0,
    text,
  };
}

function submit(runtime: LocalModelRuntime, item = evidence()) {
  return runtime.dispatch({ action: "submit", evidence: item });
}

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("LIFE local runtime contracts", () => {
  it("detects capabilities without allocating a GPU adapter", () => {
    expect(detectRuntimeCapabilities({}).memoryGiB).toBeNull();
    expect(
      detectRuntimeCapabilities({ gpu: {}, deviceMemory: 8 }),
    ).toMatchObject({
      webGpuApi: true,
      wasm: true,
      memoryGiB: 8,
    });
    expect(runtimeBudget(8).cacheBytes).toBeGreaterThan(
      runtimeBudget(null).cacheBytes,
    );
    expect(runtimeBudget(null).queueLimit).toBe(16);
  });

  it("requires explicit consent and rejects unsupported models", async () => {
    const runtime = new LocalModelRuntime();
    expect(runtime.status().state).toBe("disabled");
    await expect(submit(runtime)).rejects.toThrow();
    await expect(
      runtime.dispatch({ ...enable, consent: false }),
    ).rejects.toThrow();
    await expect(
      runtime.dispatch({ ...enable, modelId: "real" }),
    ).rejects.toThrow();
    await runtime.dispatch(enable);
    expect(runtime.status().state).toBe("ready");
    expect(await submit(runtime)).toMatchObject({
      kind: "embedding",
      cached: false,
      values: [1, 0, 0, 0, 0, 0, 0, 0],
    });
    expect(await submit(runtime)).toMatchObject({ cached: true });
    expect(await submit(runtime, evidence(0, "Music"))).toMatchObject({
      cached: false,
      values: [0, 1, 0, 0, 0, 0, 0, 0],
    });
    await runtime.dispatch({ action: "forget", entryId: evidence().entryId });
    expect(runtime.status().cache.entries).toBe(0);
    runtime.revoke();
    expect(runtime.status()).toMatchObject({
      state: "disabled",
      pending: 0,
      cache: { entries: 0 },
    });
  });

  it("bounds cache and versions identity without trusting fingerprint alone", () => {
    const cache = new RuntimeCache({
      ...runtimeBudget(null),
      maxCacheEntries: 1,
    });
    const first = runtimeCacheKey(syntheticModel, evidence());
    const second = runtimeCacheKey(syntheticModel, evidence(0, "Music"));
    expect(first).not.toBe(second);
    expect(
      runtimeCacheKey({ ...syntheticModel, version: "2" }, evidence()),
    ).not.toBe(first);
    cache.put(first, evidence().entryId, [1]);
    cache.put(second, evidence().entryId, [2]);
    expect(cache.get(first)).toBeUndefined();
    expect(cache.get(second)).toEqual([2]);
    cache.clear();
    expect(cache.stats.estimatedBytes).toBe(0);
  });
});

describe("LIFE local runtime scheduling", () => {
  it("deduplicates active work, bounds the queue and serializes jobs", async () => {
    const gate = deferred();
    let calls = 0;
    class Provider extends AsyncSyntheticProvider {
      override async embed(text: string, signal: AbortSignal) {
        calls++;
        await gate.promise;
        return super.embed(text, signal);
      }
    }
    const runtime = new LocalModelRuntime(() => new Provider(), {
      ...runtimeBudget(null),
      queueLimit: 2,
    });
    await runtime.dispatch(enable);
    const first = submit(runtime);
    const duplicate = submit(runtime);
    const second = submit(runtime, evidence(1, "Music"));
    await expect(submit(runtime, evidence(2))).rejects.toThrow("queue full");
    expect(runtime.status().pending).toBe(2);
    expect(calls).toBe(1);
    gate.resolve();
    await Promise.all([first, duplicate, second]);
    expect(calls).toBe(2);
    expect(runtime.status().cache.entries).toBe(2);
    runtime.revoke();
  });

  it("times out an uncooperative provider and rejects later results", async () => {
    const gate = deferred();
    class Provider extends AsyncSyntheticProvider {
      override async embed(text: string) {
        await gate.promise;
        return super.embed(text, new AbortController().signal);
      }
    }
    const runtime = new LocalModelRuntime(() => new Provider(), {
      ...runtimeBudget(null),
      timeoutMs: 20,
    });
    await runtime.dispatch(enable);
    await expect(submit(runtime)).rejects.toThrow();
    expect(runtime.status()).toMatchObject({
      state: "faulted",
      cache: { entries: 0 },
      pending: 0,
    });
    gate.resolve();
    await Promise.resolve();
    expect(runtime.status().cache.entries).toBe(0);
  });

  it("revokes loading and pending work without publishing stale data", async () => {
    const gate = deferred();
    class Provider extends AsyncSyntheticProvider {
      override async load() {
        await gate.promise;
      }
    }
    const runtime = new LocalModelRuntime(() => new Provider());
    const loading = runtime.dispatch(enable);
    runtime.revoke();
    await expect(loading).rejects.toThrow();
    gate.resolve();
    expect(runtime.status().state).toBe("disabled");
  });

  it("isolates worker sessions and revokes on snapshot replacement", async () => {
    const a = createWorkerEngine();
    const b = createWorkerEngine();
    await a.runtime(enable);
    await a.runtime({ action: "submit", evidence: evidence() });
    await expect(
      b.runtime({ action: "submit", evidence: evidence() }),
    ).rejects.toThrow();
    a.search({
      revision: 1,
      snapshot: { entries: [], contexts: [] },
      query: { text: "x", limit: 1 },
    });
    expect(await a.runtime({ action: "status" })).toMatchObject({
      state: "disabled",
      cache: { entries: 0 },
    });
  });
});

describe("LIFE local runtime cancellation", () => {
  it("forgets queued work and revokes active work", async () => {
    const gate = deferred();
    class Provider extends AsyncSyntheticProvider {
      override async embed(text: string, signal: AbortSignal) {
        await gate.promise;
        return super.embed(text, signal);
      }
    }
    const runtime = new LocalModelRuntime(() => new Provider());
    await runtime.dispatch(enable);
    const active = submit(runtime);
    const queued = submit(runtime, evidence(1));
    const queuedRejected = expect(queued).rejects.toThrow();
    const activeRejected = expect(active).rejects.toThrow();
    await runtime.dispatch({ action: "forget", entryId: evidence(1).entryId });
    await queuedRejected;
    expect(runtime.status().pending).toBe(1);
    runtime.revoke();
    await activeRejected;
    gate.resolve();
    expect(runtime.status()).toMatchObject({
      state: "disabled",
      pending: 0,
      cache: { entries: 0 },
    });
  });
});

function percentile(samples: number[], fraction: number) {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * fraction) - 1] ?? 0;
}

describe("LIFE async synthetic runtime benchmark", () => {
  it("measures cold submissions, warm cache and memory budget", async () => {
    const runtime = new LocalModelRuntime(undefined, runtimeBudget(null));
    await runtime.dispatch(enable);
    const words = ["Viagem", "Music", "Senderismo", "Étude", "Trabalho"];
    const cold: number[] = [];
    const warm: number[] = [];
    const heapBefore = process.memoryUsage().heapUsed;
    for (let i = 0; i < 250; i++) {
      const item = evidence(i, words[i % words.length]);
      const start = performance.now();
      await submit(runtime, item);
      cold.push(performance.now() - start);
      const warmStart = performance.now();
      expect(await submit(runtime, item)).toMatchObject({ cached: true });
      warm.push(performance.now() - warmStart);
    }
    const status = runtime.status();
    expect(status.cache.entries).toBe(250);
    expect(status.cache.estimatedBytes).toBeLessThanOrEqual(
      status.budget.cacheBytes,
    );
    console.info(
      "LIFE_INTEL_RUNTIME_BENCH " +
        JSON.stringify({
          submissions: cold.length,
          cacheEntries: status.cache.entries,
          estimatedCacheBytes: status.cache.estimatedBytes,
          heapDeltaBytes: process.memoryUsage().heapUsed - heapBefore,
          coldP50Ms: percentile(cold, 0.5),
          coldP95Ms: percentile(cold, 0.95),
          warmP50Ms: percentile(warm, 0.5),
          warmP95Ms: percentile(warm, 0.95),
        }),
    );
    runtime.revoke();
    expect(runtime.status().cache.entries).toBe(0);
  });
});
