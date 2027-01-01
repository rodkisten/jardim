import { FixtureAcquisition } from "./artifact-acquisition";
import { AsyncSyntheticProvider } from "./runtime-provider";
import type { AsyncVectorProvider } from "./runtime-contract";

// Adapter validates the fixture acquisition lease; it never parses or executes ONNX.
export class FixtureEmbeddingAdapter implements AsyncVectorProvider {
  private readonly provider = new AsyncSyntheticProvider();
  readonly model = this.provider.model;
  private lease?: number;

  constructor(private readonly acquisition: FixtureAcquisition) {}

  async load(signal: AbortSignal) {
    signal.throwIfAborted();
    this.lease = this.acquisition.lease();
    await this.provider.load(signal);
  }

  async embed(text: string, signal: AbortSignal) {
    const lease = this.lease;
    if (lease === undefined) throw new Error("LIFE fixture adapter not loaded");
    this.acquisition.assertLease(lease);
    const result = await this.provider.embed(text, signal);
    this.acquisition.assertLease(lease);
    return result;
  }

  dispose() {
    this.lease = undefined;
    this.provider.dispose();
  }
}
