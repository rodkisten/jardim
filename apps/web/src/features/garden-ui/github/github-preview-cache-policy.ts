export interface GitHubPreviewTarget {
  url: string;
  kind: "commit" | "pull";
}

const IMMUTABLE_TTL = 30 * 60 * 1000;
const MUTABLE_TTL = 30 * 1000;

export function githubPreviewCacheKey(
  target: GitHubPreviewTarget,
  params: Record<string, string>,
): string {
  return JSON.stringify([
    target.kind,
    target.url,
    Object.entries(params).sort(([a], [b]) => a.localeCompare(b)),
  ]);
}

export function githubPreviewCacheTtl(target: GitHubPreviewTarget): number {
  if (target.kind !== "commit") {
    return MUTABLE_TTL;
  }

  try {
    const url = new URL(target.url);

    const immutable =
      url.hostname === "github.com" &&
      /^\/[^/]+\/[^/]+\/commit\/[a-f0-9]{40}\/?$/i.test(url.pathname);

    return immutable ? IMMUTABLE_TTL : MUTABLE_TTL;
  } catch {
    return MUTABLE_TTL;
  }
}

export function isCacheableGitHubPreview(value: unknown): boolean {
  if (value === null || typeof value !== "object") {
    return false;
  }

  if ("status" in value) {
    return value.status === "ok";
  }

  if ("error" in value) return false;

  return "files" in value || "patch" in value;
}
