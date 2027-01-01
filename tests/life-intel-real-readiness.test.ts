import { describe, expect, it } from "vitest";
import {
  DisabledRealEmbeddingAdapter,
  formatE5Input,
  poolE5HiddenStates,
  tokenizedInputSchema,
} from "../apps/web/src/features/life/intelligence/real-embedding-contract";
import {
  fitsRealModelBudget,
  realModelBudget,
  realProviderReadiness,
} from "../apps/web/src/features/life/intelligence/real-provider-plan";
import { evaluateExpandedBaseline } from "../apps/web/src/features/life/intelligence/expanded-model-evaluation";
import { getLocalModel } from "../apps/web/src/features/life/intelligence/model-registry";
import { ArtifactWorker } from "../apps/web/src/features/life/intelligence/artifact-worker";

describe("LIFE INTEL real provider readiness", () => {
  it("pins code provenance but blocks unverified weights", () => {
    const report = realProviderReadiness();
    expect(report.plan).toMatchObject({
      dimensions: 384,
      plannedQuantization: "int8",
      activation: "blocked",
      artifactLicense: "unverified",
      artifactSha256: null,
      artifactRevision: null,
    });
    expect(report.runtimes.map((runtime) => runtime.repositoryLicense)).toEqual(
      ["MIT", "Apache-2.0"],
    );
    expect(getLocalModel(report.plan.modelId)).toBeUndefined();
  });

  it("rejects all real adapter calls", async () => {
    const adapter = new DisabledRealEmbeddingAdapter();
    const signal = new AbortController().signal;
    await expect(adapter.load(signal)).rejects.toThrow("blocked");
    await expect(
      adapter.embed({ purpose: "query", text: "fixture" }, signal),
    ).rejects.toThrow("blocked");
    adapter.dispose();
  });

  it("validates E5 input and token shapes", () => {
    expect(formatE5Input({ purpose: "query", text: " viagem " })).toBe(
      "query: viagem",
    );
    expect(formatE5Input({ purpose: "passage", text: "voyage" })).toBe(
      "passage: voyage",
    );
    expect(() =>
      formatE5Input({ purpose: "unknown", text: "fixture" }),
    ).toThrow();
    expect(
      tokenizedInputSchema.safeParse({ inputIds: [1, 2], attentionMask: [1] })
        .success,
    ).toBe(false);
    expect(
      tokenizedInputSchema.safeParse({ inputIds: [1], attentionMask: [0] })
        .success,
    ).toBe(false);
    expect(
      tokenizedInputSchema.safeParse({
        inputIds: Array(257).fill(1),
        attentionMask: Array(257).fill(1),
      }).success,
    ).toBe(false);
  });

  it("pools only unmasked tokens and normalizes to 384 dimensions", () => {
    const row = (a: number, b: number) => [a, b, ...Array<number>(382).fill(0)];
    const tokens = tokenizedInputSchema.parse({
      inputIds: [1, 2, 0],
      attentionMask: [1, 1, 0],
    });
    const vector = poolE5HiddenStates(
      [row(2, 0), row(0, 2), row(999, 999)],
      tokens,
    );
    expect(vector).toHaveLength(384);
    expect(vector[0]).toBeCloseTo(Math.SQRT1_2);
    expect(vector[1]).toBeCloseTo(Math.SQRT1_2);
    expect(() => poolE5HiddenStates([row(2, 0)], tokens)).toThrow();
    expect(() =>
      poolE5HiddenStates([[1], row(0, 2), row(0, 0)], tokens),
    ).toThrow();
    expect(() =>
      poolE5HiddenStates([row(0, 0), row(0, 0), row(1, 1)], tokens),
    ).toThrow();
  });
});

describe("LIFE INTEL evaluation and admission", () => {
  it("uses conservative memory limits and rejects invalid estimates", () => {
    const low = realModelBudget(null);
    const high = realModelBudget(8);
    expect(low.downloadBytes).toBe(64 * 1024 * 1024);
    expect(high.workingBytes).toBe(384 * 1024 * 1024);
    expect(
      fitsRealModelBudget(
        { downloadBytes: low.downloadBytes, workingBytes: low.workingBytes },
        low,
      ),
    ).toBe(true);
    expect(
      fitsRealModelBudget(
        { downloadBytes: low.downloadBytes + 1, workingBytes: 1 },
        low,
      ),
    ).toBe(false);
    expect(
      fitsRealModelBudget({ downloadBytes: NaN, workingBytes: 1 }, high),
    ).toBe(false);
  });

  it("compares three baselines without claiming real model quality", () => {
    const report = evaluateExpandedBaseline();
    expect(report).toMatchObject({
      documents: 12,
      queries: 28,
      activation: "blocked",
      purpose: "synthetic-baseline-only",
    });
    for (const metrics of [
      report.lexical,
      report.syntheticVector,
      report.syntheticHybrid,
    ]) {
      expect(metrics).toMatchObject({ positives: 22, negatives: 6 });
      expect(metrics.recallAt3).toBeGreaterThanOrEqual(0);
      expect(metrics.recallAt3).toBeLessThanOrEqual(1);
      expect(metrics.p95Ms).toBeGreaterThanOrEqual(0);
    }
    console.log("LIFE_INTEL_REAL_READINESS_BENCH " + JSON.stringify(report));
  });

  it("requires fixture consent and revokes expanded evaluation", async () => {
    const worker = new ArtifactWorker();
    await expect(
      worker.dispatch({ action: "evaluate-expanded" }),
    ).rejects.toThrow("required");
    await expect(worker.dispatch({ action: "enable-real" })).rejects.toThrow();
    await worker.dispatch({ action: "acquire", consent: "fixture-only" });
    await expect(
      worker.dispatch({ action: "evaluate-expanded" }),
    ).resolves.toMatchObject({ queries: 28, activation: "blocked" });
    worker.revoke();
    await expect(
      worker.dispatch({ action: "evaluate-expanded" }),
    ).rejects.toThrow("required");
  });
});
