export type AudioTarget = { audioId?: string; audioStartMs?: number };

export function parseAudioTarget(search: Record<string, unknown>): AudioTarget {
  const { audioId, audioStartMs } = search;
  if (typeof audioId !== "string" ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(audioId) ||
      typeof audioStartMs !== "number" ||
      !Number.isSafeInteger(audioStartMs) || audioStartMs < 0 ||
      audioStartMs > 86400000) return {};
  return { audioId, audioStartMs };
}
