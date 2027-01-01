import type { Evidence } from "./foundation";
import { getLocalModel, validateVector } from "./model-registry";
import { normalizeL2 } from "./vector-engine";
import {
  detectRuntimeCapabilities,
  runtimeBudget,
  type RuntimeBudget,
} from "./runtime-capabilities";
import {
  runtimeCommandSchema,
  type AsyncVectorProvider,
  type RuntimeState,
} from "./runtime-contract";
import { RuntimeCache, runtimeCacheKey } from "./runtime-cache";
import { AsyncSyntheticProvider, withDeadline } from "./runtime-provider";
import { RuntimeQueue } from "./runtime-queue";

export class LocalModelRuntime {
  private state: RuntimeState = "disabled";
  private readonly capabilities = detectRuntimeCapabilities();
  private readonly budget: RuntimeBudget;
  private readonly cache: RuntimeCache;
  private queue: RuntimeQueue;
  private provider?: AsyncVectorProvider;
  private loading?: AbortController;
  private generation = 0;

  constructor(
    private readonly factory = () =>
      new AsyncSyntheticProvider() as AsyncVectorProvider,
    budget?: RuntimeBudget,
  ) {
    this.budget = budget ?? runtimeBudget(this.capabilities.memoryGiB);
    this.cache = new RuntimeCache(this.budget);
    this.queue = new RuntimeQueue(this.budget.queueLimit);
  }

  status() {
    return {
      kind: "status" as const,
      state: this.state,
      capabilities: this.capabilities,
      budget: this.budget,
      pending: this.queue.size,
      cache: this.cache.stats,
    };
  }

  private stop(state: RuntimeState) {
    this.generation++;
    this.state = state;
    this.loading?.abort();
    this.loading = undefined;
    this.queue.clear();
    this.queue = new RuntimeQueue(this.budget.queueLimit);
    this.cache.clear();
    const provider = this.provider;
    this.provider = undefined;
    provider?.dispose();
  }

  revoke() {
    this.stop("disabled");
  }

  private async enable(modelId: string) {
    if (this.state === "ready" || this.state === "loading") {
      throw new Error("LIFE runtime already enabled");
    }
    const model = getLocalModel(modelId);
    if (!model) throw new Error("LIFE runtime model unavailable");
    const provider = this.factory();
    if (JSON.stringify(model) !== JSON.stringify(provider.model)) {
      provider.dispose();
      throw new Error("LIFE runtime incompatible provider");
    }
    const generation = ++this.generation;
    const controller = new AbortController();
    this.provider = provider;
    this.loading = controller;
    this.state = "loading";
    try {
      await withDeadline(
        () => provider.load(controller.signal),
        controller,
        this.budget.timeoutMs,
      );
      if (generation !== this.generation)
        throw new Error("LIFE runtime stale load");
      this.loading = undefined;
      this.state = "ready";
      return this.status();
    } catch {
      if (generation === this.generation) this.stop("faulted");
      throw new Error("LIFE runtime load failed");
    }
  }

  private async compute(
    provider: AsyncVectorProvider,
    evidence: Evidence,
    generation: number,
    controller: AbortController,
  ) {
    try {
      const output = await withDeadline(
        () => provider.embed(evidence.text, controller.signal),
        controller,
        this.budget.timeoutMs,
      );
      if (generation !== this.generation)
        throw new Error("LIFE runtime stale job");
      controller.signal.throwIfAborted();
      return normalizeL2(validateVector(provider.model, output));
    } catch {
      // An uncooperative provider must never be reused after failure or abort.
      if (generation === this.generation) this.stop("faulted");
      throw new Error("LIFE runtime inference failed");
    }
  }

  private async submit(evidence: Evidence) {
    const provider = this.provider;
    if (this.state !== "ready" || !provider) {
      throw new Error("LIFE runtime consent required");
    }
    const generation = this.generation;
    const key = runtimeCacheKey(provider.model, evidence);
    const cached = this.cache.get(key);
    const values =
      cached ??
      (await this.queue.enqueue(key, evidence.entryId, async (controller) => {
        const vector = await this.compute(
          provider,
          evidence,
          generation,
          controller,
        );
        controller.signal.throwIfAborted();
        this.cache.put(key, evidence.entryId, vector);
        return vector;
      }));
    if (generation !== this.generation)
      throw new Error("LIFE runtime stale job");
    return {
      kind: "embedding" as const,
      modelId: provider.model.id,
      version: provider.model.version,
      cached: cached !== undefined,
      values: [...values],
    };
  }

  async dispatch(input: unknown) {
    const command = runtimeCommandSchema.parse(input);
    switch (command.action) {
      case "enable":
        return this.enable(command.modelId);
      case "submit":
        return this.submit(command.evidence);
      case "forget":
        this.cache.forget(command.entryId);
        this.queue.forget(command.entryId);
        return this.status();
      case "revoke":
        this.revoke();
        return this.status();
      case "status":
        return this.status();
    }
  }
}
