import type { Root } from "postcss";
export function collectRadiusTokens(
  sources: Iterable<string | Root>,
): Map<string, Set<string>>;
export function resolveStableTokens(
  tokens: Map<string, Set<string>>,
): Record<string, string>;
