import { GitHubPreviewCache } from "./github-preview-cache";
import { GitHubPreviewInflight } from "./github-preview-inflight";

import {
  githubPreviewCacheKey,
  githubPreviewCacheTtl,
  isCacheableGitHubPreview,
  type GitHubPreviewTarget,
} from "./github-preview-cache-policy";

import {
  consumePrefetched,
  getGitHubPreviewMetrics,
  recordPreviewMetric,
  rememberPrefetched,
  resetGitHubPreviewMetrics,
} from "./github-preview-metrics";

const cache = new GitHubPreviewCache({
  maxBytes: 8 * 1024 * 1024,
  maxEntries: 128,
});

const inflight = new GitHubPreviewInflight();

let generation = 0;
let lifecycleInstalled = false;
let sessionInvalidated = false;

type RequestIntent = "foreground" | "preload";

function installLifecycle(): void {
  if (lifecycleInstalled) return;

  lifecycleInstalled = true;

  navigator.serviceWorker?.addEventListener(
    "message",
    (event: MessageEvent) => {
      if (event.data?.type === "JARDIM_AUTH_INVALIDATED") {
        sessionInvalidated = true;
        clearGitHubPreviewCache();
      }
    },
  );

  window.addEventListener("pagehide", () => {
    clearGitHubPreviewCache();
  });
}

async function loadMeasured<T>(
  load: (signal?: AbortSignal) => Promise<T>,
  signal: AbortSignal,
  currentGeneration: number,
): Promise<T> {
  const startedAt = performance.now();

  recordPreviewMetric("networkRequests");

  try {
    const result = await load(signal);

    signal.throwIfAborted();

    if (generation === currentGeneration) {
      recordPreviewMetric("networkSuccesses");
    }

    return result;
  } catch (error) {
    if (generation === currentGeneration) {
      recordPreviewMetric(signal.aborted ? "networkAborts" : "networkFailures");
    }

    throw error;
  } finally {
    if (generation === currentGeneration) {
      recordPreviewMetric("networkDurationMs", performance.now() - startedAt);
    }
  }
}

export async function withGitHubPreviewCache<T>(
  target: GitHubPreviewTarget,
  params: Record<string, string>,
  load: (signal?: AbortSignal) => Promise<T>,
  signal?: AbortSignal,
  intent: RequestIntent = "foreground",
): Promise<T> {
  signal?.throwIfAborted();

  if (typeof window === "undefined") {
    return load(signal);
  }

  installLifecycle();

  if (sessionInvalidated) {
    throw new DOMException("Session invalidated", "AbortError");
  }

  const key = githubPreviewCacheKey(target, params);
  const cached = cache.get<T>(key);

  if (cached !== undefined) {
    if (intent === "foreground") {
      recordPreviewMetric("hits");
      consumePrefetched(key);
    }

    return cached;
  }

  if (intent === "foreground") {
    recordPreviewMetric("misses");
  }

  const currentGeneration = generation;

  const result = await inflight.run(
    key,
    async (sharedSignal) => {
      const value = await loadMeasured(load, sharedSignal, currentGeneration);

      sharedSignal.throwIfAborted();

      if (generation === currentGeneration && isCacheableGitHubPreview(value)) {
        const stored = cache.set(key, value, githubPreviewCacheTtl(target));

        if (stored && intent === "preload") {
          rememberPrefetched(key);
        }
      }

      return value;
    },
    signal,
  );

  if (intent === "foreground" && generation === currentGeneration) {
    consumePrefetched(key);
  }

  return result;
}

export function clearGitHubPreviewCache(): void {
  generation += 1;

  cache.clear();
  inflight.clear();
  resetGitHubPreviewMetrics();
}

export function getGitHubPreviewCacheStats() {
  return {
    ...cache.stats(),
    inflight: inflight.stats(),
    metrics: getGitHubPreviewMetrics(),
  };
}
