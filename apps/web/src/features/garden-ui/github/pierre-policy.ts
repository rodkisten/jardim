export const PIERRE_VIRTUALIZATION_LINES = 500;
export const PIERRE_MAIN_THREAD_CHARACTERS = 8_192;
export const PIERRE_AST_CACHE_SIZE = 32;

export function resolvePierrePoolSize(hardwareConcurrency?: number): number {
  const cores = hardwareConcurrency ?? 2;

  if (!Number.isFinite(cores) || cores < 2) {
    return 1;
  }

  return Math.max(1, Math.min(3, Math.floor(cores / 2)));
}

export function shouldVirtualizePierrePatch(patch: string): boolean {
  let lines = 1;

  for (let index = 0; index < patch.length; index++) {
    if (patch.charCodeAt(index) !== 10) {
      continue;
    }

    lines++;

    if (lines >= PIERRE_VIRTUALIZATION_LINES) {
      return true;
    }
  }

  return false;
}

export function shouldUsePierreWorkers(patch: string): boolean {
  return patch.length > PIERRE_MAIN_THREAD_CHARACTERS;
}
