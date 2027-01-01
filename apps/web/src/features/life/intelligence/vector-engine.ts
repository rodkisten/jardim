// Scale before squaring to avoid overflow and underflow for finite inputs.
export function normalizeL2(values: readonly number[]): number[] {
  let scale = 0;
  for (const value of values) {
    if (!Number.isFinite(value)) throw new Error("LIFE non-finite vector");
    scale = Math.max(scale, Math.abs(value));
  }
  if (!scale) return values.map(() => 0);
  const scaled = values.map((value) => value / scale);
  const norm = Math.sqrt(scaled.reduce((sum, value) => sum + value * value, 0));
  return scaled.map((value) => value / norm);
}

export function normalizedDot(a: readonly number[], b: readonly number[]) {
  if (a.length !== b.length) throw new Error("LIFE dimension mismatch");
  const score = a.reduce((sum, value, index) => sum + value * b[index]!, 0);
  return Math.max(-1, Math.min(1, score));
}

export function cosineSimilarity(a: readonly number[], b: readonly number[]) {
  return normalizedDot(normalizeL2(a), normalizeL2(b));
}

export function topK<T extends { id: string; score: number }>(
  candidates: readonly T[],
  limit: number,
): T[] {
  if (!Number.isSafeInteger(limit) || limit < 0) {
    throw new Error("LIFE invalid vector limit");
  }
  return candidates
    .filter((item) => Number.isFinite(item.score))
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    .slice(0, limit);
}
