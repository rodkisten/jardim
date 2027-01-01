import { describe, expect, it } from "vitest";
import { FixtureAcquisition } from "../apps/web/src/features/life/intelligence/artifact-acquisition";
import {
  fixtureManifest,
  sha256Hex,
  validateFixtureManifest,
} from "../apps/web/src/features/life/intelligence/artifact-manifest";
import { FixtureEmbeddingAdapter } from "../apps/web/src/features/life/intelligence/artifact-provider";
import { modelCandidates } from "../apps/web/src/features/life/intelligence/model-catalog";
import {
  evaluateCriteria,
  evaluateSyntheticModel,
} from "../apps/web/src/features/life/intelligence/model-evaluation";
import { LocalModelRuntime } from "../apps/web/src/features/life/intelligence/runtime-controller";
import { createWorkerEngine } from "../apps/web/src/features/life/intelligence/worker-engine";

describe("LIFE artifact trust and catalog", () => {
  it("marks source licenses separately from non-approved weights", () => {
    expect(modelCandidates).toHaveLength(3);
    for (const candidate of modelCandidates) {
      expect(candidate).toMatchObject({
        artifactLicense: "unverified",
        artifactRevision: null,
        acquisition: "blocked",
      });
      expect(candidate.sourceRevision).toMatch(/^[a-f0-9]{40}$/);
    }
  });

  it("verifies SHA-256 against the pinned fixture manifest", async () => {
    expect(await sha256Hex(new TextEncoder().encode("hello"))).toBe(
      fixtureManifest.artifacts[0]?.sha256,
    );
    expect(await sha256Hex(new TextEncoder().encode("world"))).toBe(
      fixtureManifest.artifacts[1]?.sha256,
    );
    expect(validateFixtureManifest(fixtureManifest)).toEqual(fixtureManifest);
    expect(() =>
      validateFixtureManifest({
        ...fixtureManifest,
        artifacts: [fixtureManifest.artifacts[0], fixtureManifest.artifacts[0]],
      }),
    ).toThrow();
  });

  it("rejects altered manifests, missing consent and excess budget", async () => {
    const acquisition = new FixtureAcquisition(undefined, 9);
    await expect(acquisition.acquire("fixture-only")).rejects.toThrow("budget");
    await expect(acquisition.acquire(false)).rejects.toThrow("consent");
    await expect(
      acquisition.acquire("fixture-only", {
        ...fixtureManifest,
        modelVersion: "2",
      }),
    ).rejects.toThrow();
    expect(acquisition.status()).toMatchObject({ ready: false, bytes: 0 });
  });
});

describe("LIFE acquisition lifecycle", () => {
  it("publishes only verified complete bundles; reuses verified bytes", async () => {
    const acquisition = new FixtureAcquisition();
    expect(await acquisition.acquire("fixture-only")).toMatchObject({
      ready: true,
      bytes: 10,
      cached: false,
    });
    expect(await acquisition.acquire("fixture-only")).toMatchObject({
      cached: true,
    });
    acquisition.revoke();
    expect(acquisition.status()).toMatchObject({ ready: false, bytes: 0 });
  });

  it("rejects corrupt second artifact atomically", async () => {
    const acquisition = new FixtureAcquisition(async (descriptor) =>
      new TextEncoder().encode(descriptor.kind === "onnx" ? "hello" : "wrong"),
    );
    await expect(acquisition.acquire("fixture-only")).rejects.toThrow(
      "integrity",
    );
    expect(acquisition.status()).toMatchObject({
      ready: false,
      bytes: 0,
      acquiring: false,
    });
  });

  it("rejects concurrent acquisition and revokes stale results", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const acquisition = new FixtureAcquisition(async () => {
      await gate;
      return new TextEncoder().encode("hello");
    });
    const first = acquisition.acquire("fixture-only");
    const rejected = expect(first).rejects.toThrow();
    await expect(acquisition.acquire("fixture-only")).rejects.toThrow("busy");
    acquisition.revoke();
    await rejected;
    release();
    expect(acquisition.status()).toMatchObject({ ready: false, bytes: 0 });
  });
});

describe("LIFE adapter and evaluation", () => {
  it("requires acquisition and invalidates the adapter after revoke", async () => {
    const acquisition = new FixtureAcquisition();
    const adapter = new FixtureEmbeddingAdapter(acquisition);
    const signal = new AbortController().signal;
    await expect(adapter.load(signal)).rejects.toThrow();
    await acquisition.acquire("fixture-only");
    await adapter.load(signal);
    expect((await adapter.embed("viagem", signal)).values[0]).toBe(1);
    acquisition.revoke();
    await acquisition.acquire("fixture-only");
    await expect(adapter.embed("viagem", signal)).rejects.toThrow("stale");
    adapter.dispose();
  });

  it("reuses the W4 runtime with a fixture-backed provider", async () => {
    const acquisition = new FixtureAcquisition();
    await acquisition.acquire("fixture-only");
    const runtime = new LocalModelRuntime(
      () => new FixtureEmbeddingAdapter(acquisition),
    );
    await runtime.dispatch({
      action: "enable",
      consent: "synthetic-only",
      modelId: "life-synthetic-concepts",
    });
    const evidence = {
      entryId: "00000000-0000-4000-8000-000000000001",
      fingerprint: "v1:0123456789abcdef",
      source: "title",
      path: "title",
      offset: 0,
      text: "Viagem",
    };
    expect(
      await runtime.dispatch({ action: "submit", evidence }),
    ).toMatchObject({
      kind: "embedding",
      cached: false,
      values: [1, 0, 0, 0, 0, 0, 0, 0],
    });
    runtime.revoke();
    acquisition.revoke();
  });

  it("reports multilingual synthetic metrics but never activates a real model", async () => {
    const acquisition = new FixtureAcquisition();
    const started = performance.now();
    await acquisition.acquire("fixture-only");
    const acquisitionMs = performance.now() - started;
    const report = await evaluateSyntheticModel(
      new FixtureEmbeddingAdapter(acquisition),
      new AbortController().signal,
    );
    expect(report).toMatchObject({
      pass: true,
      activation: "blocked",
      fallback: "lexical",
      metrics: {
        positives: 8,
        negatives: 3,
        recallAt3: 1,
        mrr: 1,
        ndcgAt3: 1,
        negativeFalsePositiveRate: 0,
      },
    });
    expect(
      evaluateCriteria({ ...report.metrics, negativeFalsePositiveRate: 0.5 }),
    ).toBe(false);
    console.info(
      "LIFE_INTEL_ARTIFACT_BENCH " +
        JSON.stringify({
          acquisitionMs,
          bytes: acquisition.status().bytes,
          ...report,
        }),
    );
  });
});

describe("LIFE artifact worker isolation", () => {
  it("blocks evaluation before acquisition and revokes on snapshot replacement", async () => {
    const a = createWorkerEngine();
    const b = createWorkerEngine();
    await expect(a.artifact({ action: "evaluate" })).rejects.toThrow();
    await a.artifact({ action: "acquire", consent: "fixture-only" });
    expect(await a.artifact({ action: "evaluate" })).toMatchObject({
      kind: "evaluation",
      report: { pass: true },
    });
    expect(await b.artifact({ action: "status" })).toMatchObject({
      ready: false,
    });
    a.search({
      revision: 1,
      snapshot: { entries: [], contexts: [] },
      query: { text: "x", limit: 1 },
    });
    expect(await a.artifact({ action: "status" })).toMatchObject({
      ready: false,
      bytes: 0,
    });
  });
});
