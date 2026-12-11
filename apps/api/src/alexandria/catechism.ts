import type { ReadingUnit } from './normalize';

/** Recognize explicit numbered Catechism paragraphs, not index ranges. */
export function catechismReference(body: string): string | undefined {
  const match = /^\s*(?:§\s*)?(\d{1,4})[.]\s+(?=\S)/u.exec(body);
  if (!match) return undefined;
  const number = Number(match[1]);
  return number >= 1 && number <= 2865 ? '§' + number : undefined;
}

export function applyCatechismReferences(units: ReadingUnit[]): ReadingUnit[] {
  const seen = new Set<string>();
  return units.map(unit => {
    const reference = catechismReference(unit.body);
    if (!reference || seen.has(reference)) return unit;
    seen.add(reference);
    return { ...unit, reference };
  });
}
