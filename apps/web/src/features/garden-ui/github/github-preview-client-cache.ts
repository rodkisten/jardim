import { GitHubPreviewCache } from "./github-preview-cache";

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

export async function withGitHubPreviewCache<T>(
  target: GitHubPreviewTarget,
  params: Record<string, string>,
  load: () => Promise<T>,
  signal?: AbortSignal,
): Promise<T> {
  signal?.throwIfAborted();

  // Never share cached responses across SSR requests.
  if (typeof window === "undefined") {
    return load();
  }

  const key = githubPreviewCacheKey(target, params);
  const cached = cache.get<T>(key);

  if (cached !== undefined) {
    return cached;
  }

  const result = await load();

  signal?.throwIfAborted();

  if (isCacheableGitHubPreview(result)) {
    cache.set(key, result, githubPreviewCacheTtl(target));
  }

  return result;
}

export function clearGitHubPreviewCache(): void {
  cache.clear();
}

export function getGitHubPreviewCacheStats() {
  return cache.stats();
}
