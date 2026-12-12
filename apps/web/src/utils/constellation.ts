import type { Memory } from "@rodkisten/jardim-contracts";
import { buildHashtagIndex, memoryHashtags } from "./hashtags";

// Bound the visual graph, not the underlying search results.
export function constellation(memories: readonly Memory[], focus?: string) {
  const index = buildHashtagIndex(memories);
  const tags = [...index].sort(
    (a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], "pt-BR"),
  );
  const selected = tags.filter(([tag]) => tag !== focus).slice(0, 11);
  if (focus && index.has(focus)) selected.unshift([focus, index.get(focus)!]);
  const nodes = selected.map(([tag, rows]) => ({ tag, count: rows.length }));
  const allowed = new Set(nodes.map((n) => n.tag));
  const weights = new Map<string, { a: string; b: string; count: number }>();
  for (const memory of memories) {
    const keys = memoryHashtags(memory)
      .filter((tag) => allowed.has(tag))
      .sort();
    for (let i = 0; i < keys.length; i++)
      for (let j = i + 1; j < keys.length; j++) {
        const a = keys[i],
          b = keys[j],
          key = JSON.stringify([a, b]);
        const edge = weights.get(key);
        if (edge) edge.count++;
        else weights.set(key, { a, b, count: 1 });
      }
  }
  return {
    nodes,
    edges: [...weights.values()].sort((a, b) => b.count - a.count),
    totalTags: index.size,
  };
}
