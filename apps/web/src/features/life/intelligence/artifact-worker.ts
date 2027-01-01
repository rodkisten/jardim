import { z } from "zod";
import { FixtureAcquisition } from "./artifact-acquisition";
import { FixtureEmbeddingAdapter } from "./artifact-provider";
import { modelCandidates } from "./model-catalog";
import { evaluateSyntheticModel } from "./model-evaluation";
import { realProviderReadiness } from "./real-provider-plan";
import { evaluateExpandedBaseline } from "./expanded-model-evaluation";
import { withDeadline } from "./runtime-provider";

const artifactCommandSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("catalog") }).strict(),
  z.object({ action: z.literal("readiness") }).strict(),
  z.object({ action: z.literal("evaluate-expanded") }).strict(),
  z.object({ action: z.literal("status") }).strict(),
  z
    .object({
      action: z.literal("acquire"),
      consent: z.literal("fixture-only"),
    })
    .strict(),
  z.object({ action: z.literal("evaluate") }).strict(),
  z.object({ action: z.literal("revoke") }).strict(),
]);

export class ArtifactWorker {
  private readonly acquisition = new FixtureAcquisition();
  private evaluation?: AbortController;

  revoke() {
    this.evaluation?.abort();
    this.evaluation = undefined;
    this.acquisition.revoke();
  }

  private async evaluate() {
    if (this.evaluation) throw new Error("LIFE evaluation busy");
    const controller = new AbortController();
    this.evaluation = controller;
    try {
      const report = await withDeadline(
        () =>
          evaluateSyntheticModel(
            new FixtureEmbeddingAdapter(this.acquisition),
            controller.signal,
          ),
        controller,
        5000,
      );
      controller.signal.throwIfAborted();
      return { kind: "evaluation" as const, report };
    } finally {
      if (this.evaluation === controller) this.evaluation = undefined;
    }
  }

  async dispatch(input: unknown) {
    const command = artifactCommandSchema.parse(input);
    switch (command.action) {
      case "readiness":
        return realProviderReadiness();
      case "evaluate-expanded": {
        const lease = this.acquisition.lease();
        const report = evaluateExpandedBaseline();
        this.acquisition.assertLease(lease);
        return report;
      }
      case "catalog":
        return { kind: "catalog" as const, candidates: modelCandidates };
      case "status":
        return { kind: "status" as const, ...this.acquisition.status() };
      case "acquire":
        return {
          kind: "acquisition" as const,
          ...(await this.acquisition.acquire(command.consent)),
        };
      case "evaluate":
        return this.evaluate();
      case "revoke":
        this.revoke();
        return { kind: "status" as const, ...this.acquisition.status() };
    }
  }
}
