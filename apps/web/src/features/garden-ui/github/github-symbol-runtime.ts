import type { SymbolResponse } from "./github-symbol-protocol";

import { SymbolCache } from "./github-symbol-cache";
import { getSymbolMetrics, recordSymbolMetric } from "./github-symbol-metrics";
import {
  estimateSymbolBytes,
  supportsSymbolSource,
  symbolCacheKey,
  symbolPolicy,
} from "./github-symbol-policy";
import { SymbolTransport } from "./github-symbol-transport";

type Success = Extract<SymbolResponse, { status: "ok" }>;

const transport = new SymbolTransport();

const cache = new SymbolCache<Success>(
  symbolPolicy.maxEntries,
  symbolPolicy.maxCacheBytes,
);

const inflight = new Map<string, Promise<Success>>();

let generation = 0;
let lifecycleInstalled = false;
let sessionInvalidated = false;

const invalidationListeners = new Set<() => void>();

export function subscribeSymbolInvalidation(listener: () => void): () => void {
  invalidationListeners.add(listener);
  return () => {
    invalidationListeners.delete(listener);
  };
}

export function clearSymbolRuntime(): void {
  generation++;
  cache.clear();
  inflight.clear();
  transport.dispose();

  for (const listener of invalidationListeners) {
    listener();
  }
}

function installLifecycle(): void {
  if (lifecycleInstalled || typeof window === "undefined") return;

  lifecycleInstalled = true;

  window.addEventListener("pagehide", clearSymbolRuntime);

  navigator.serviceWorker?.addEventListener("message", (event) => {
    if (event.data?.type === "JARDIM_AUTH_INVALIDATED") {
      sessionInvalidated = true;
      clearSymbolRuntime();
    }
  });
}

async function analyze(
  key: string,
  filename: string,
  contents: string,
): Promise<Success> {
  const currentGeneration = generation;

  try {
    const result = await transport.request(filename, contents);

    if (result.status === "error") {
      throw new Error(result.message);
    }

    if (generation !== currentGeneration) {
      throw new DOMException("Análise invalidada.", "AbortError");
    }

    if (generation === currentGeneration) {
      cache.set(key, result, estimateSymbolBytes(key, result));
      recordSymbolMetric("completed");
      recordSymbolMetric("parseDurationMs", result.durationMs);
    }

    return result;
  } catch (error) {
    if (generation === currentGeneration) {
      recordSymbolMetric("failed");
    }
    throw error;
  }
}

export function requestGitHubSymbols(
  filename: string,
  contents: string,
): Promise<Success> {
  installLifecycle();

  if (sessionInvalidated) {
    return Promise.reject(new DOMException("Sessão invalidada.", "AbortError"));
  }

  if (!supportsSymbolSource(contents)) {
    return Promise.reject(new Error("Arquivo grande demais."));
  }

  const key = symbolCacheKey(filename, contents);
  const cached = cache.get(key);

  if (cached) {
    recordSymbolMetric("hits");
    return Promise.resolve(cached);
  }

  recordSymbolMetric("misses");

  const existing = inflight.get(key);

  if (existing) {
    recordSymbolMetric("deduplicated");
    return existing;
  }

  const request = analyze(key, filename, contents).finally(() => {
    if (inflight.get(key) === request) inflight.delete(key);
  });

  inflight.set(key, request);

  return request;
}

export function getSymbolRuntimeStats() {
  return {
    ...getSymbolMetrics(),
    cache: cache.stats(),
    inflight: inflight.size,
  };
}
