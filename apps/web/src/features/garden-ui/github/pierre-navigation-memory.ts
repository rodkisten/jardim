import type { CodeViewHandle } from "@pierre/diffs/react";

type Handle = CodeViewHandle<undefined, undefined>;

export type PierreNavigationSnapshot = {
  anchor?: ReturnType<Handle["captureScrollAnchor"]>;
  selection?: ReturnType<Handle["getSelectedLines"]>;
};

export type PierreNavigationMemory = Map<string, PierreNavigationSnapshot>;

const MAX_ENTRIES = 128;

export function rememberPierreNavigation(
  memory: PierreNavigationMemory,
  key: string,
  snapshot: PierreNavigationSnapshot,
) {
  const previous = memory.get(key);

  memory.delete(key);
  memory.set(key, { ...previous, ...snapshot });

  if (memory.size <= MAX_ENTRIES) return;

  const oldest = memory.keys().next();

  if (!oldest.done) {
    memory.delete(oldest.value);
  }
}

export function pierreNavigationKey(
  url: string,
  kind: string,
  filename: string,
  side: string,
  sha: string,
) {
  return JSON.stringify([url, kind, filename, side, sha]);
}
