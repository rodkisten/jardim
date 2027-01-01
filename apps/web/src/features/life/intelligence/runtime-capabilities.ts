type NavigatorHints = { gpu?: unknown; deviceMemory?: unknown };

export function detectRuntimeCapabilities(
  hints: NavigatorHints = (typeof navigator === "undefined"
    ? {}
    : navigator) as NavigatorHints,
) {
  const memory = hints.deviceMemory;
  const memoryGiB =
    typeof memory === "number" && Number.isFinite(memory) && memory > 0
      ? Math.min(memory, 16)
      : null;
  // Presence is not proof that a WebGPU adapter is usable. No GPU allocation.
  return {
    webGpuApi: Boolean(hints.gpu),
    wasm:
      typeof WebAssembly !== "undefined" &&
      WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])),
    memoryGiB,
  };
}

export function runtimeBudget(memoryGiB: number | null) {
  // Conservative synthetic limits, not a measurement of available device RAM.
  const tier = memoryGiB !== null && memoryGiB >= 4 ? 2 : 1;
  return {
    cacheBytes: tier * 512 * 1024,
    queueLimit: tier * 16,
    maxCacheEntries: tier * 256,
    timeoutMs: 5000,
  };
}

export type RuntimeBudget = ReturnType<typeof runtimeBudget>;
