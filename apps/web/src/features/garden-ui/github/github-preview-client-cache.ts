import { GitHubPreviewCache } from "./github-preview-cache";
import { GitHubPreviewInflight } from "./github-preview-inflight";

import {
  githubPreviewCacheKey,
  githubPreviewCacheTtl,
  isCacheableGitHubPreview,
  type GitHubPreviewTarget,
} from "./github-preview-cache-policy";

const cache = new GitHubPreviewCache({
  maxBytes: 8 * 1024 * 1024,
  maxEntries: 128,
});

const inflight = new GitHubPreviewInflight();

let generation = 0;

export async function withGitHubPreviewCache<T>(
  target: GitHubPreviewTarget,
  params: Record<string, string>,
  load: (signal?: AbortSignal) => Promise<T>,
  signal?: AbortSignal,
): Promise<T> {
  signal?.throwIfAborted();

  if (typeof window === "undefined") {
    return load(signal);
  }

  const key = githubPreviewCacheKey(target, params);
  const cached = cache.get<T>(key);

  if (cached !== undefined) {
    return cached;
  }

  const currentGeneration = generation;

  return inflight.run(
    key,
    async (sharedSignal) => {
      const result = await load(sharedSignal);

      sharedSignal.throwIfAborted();

      if (
        generation === currentGeneration &&
        isCacheableGitHubPreview(result)
      ) {
        cache.set(key, result, githubPreviewCacheTtl(target));
      }

      return result;
    },
    signal,
  );
}

export function clearGitHubPreviewCache(): void {
  generation += 1;

  cache.clear();
  inflight.clear();
}

export function getGitHubPreviewCacheStats() {
  return {
    ...cache.stats(),
    inflight: inflight.stats(),
  };
}
