import type { AsyncVectorProvider } from "./runtime-contract";
import { SyntheticVectorProvider } from "./model-registry";

// The only registered async provider wraps the existing deterministic fixture.
export class AsyncSyntheticProvider implements AsyncVectorProvider {
  private readonly provider = new SyntheticVectorProvider();
  readonly model = this.provider.model;

  async load(signal: AbortSignal) {
    signal.throwIfAborted();
  }

  async embed(text: string, signal: AbortSignal) {
    signal.throwIfAborted();
    await Promise.resolve();
    signal.throwIfAborted();
    return this.provider.embed(text);
  }

  dispose() {
    // No model allocation or external resource exists in this fixture.
  }
}

// Race against cancellation even if a future provider ignores its signal.
export function withDeadline<T>(
  operation: () => Promise<T>,
  controller: AbortController,
  timeoutMs: number,
): Promise<T> {
  const { signal } = controller;
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", abort);
    };
    const abort = () => {
      cleanup();
      reject(new Error("LIFE runtime cancelled or timed out"));
    };
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    signal.addEventListener("abort", abort, { once: true });
    Promise.resolve()
      .then(() => {
        signal.throwIfAborted();
        return operation();
      })
      .then(resolve, reject)
      .finally(cleanup);
    if (signal.aborted) abort();
  });
}
