import { parseScriptureReference } from "./scripture-reference";

// Scan chapter and verse references without consuming surrounding prose.
export function scanScriptureReferences(text: string) {
  const matches: { start: number; end: number; label: string }[] = [];
  const pattern =
    /(?<![\p{L}\d])(?:[1-3]\s*)?[\p{L}]+(?:[ .-]+[\p{L}]+){0,3}\s+\d{1,3}(?:\s*[:,]\s*\d{1,3}(?:\s*[-–]\s*\d{1,3})?)?(?![\p{L}\d]|\s*[:,]\s*\d)/gu;
  for (const match of text.matchAll(pattern)) {
    const candidate = match[0];
    const offsets = [
      0,
      ...Array.from(
        candidate.matchAll(/\s+(?=[\p{L}\d])/gu),
        (space) => space.index! + space[0].length,
      ),
    ];
    for (const offset of offsets) {
      const label = candidate.slice(offset);
      if (!parseScriptureReference(label)) continue;
      const start = match.index! + offset;
      matches.push({ start, end: start + label.length, label });
      break;
    }
  }
  return matches;
}
