import { catechismReference } from "./catechism";
import type { ReadingUnit } from "./normalize";

export const CATECHISM_PARAGRAPH_COUNT = 2865;

/** Audit numbered paragraphs without modifying the imported text. */
export function auditCatechism(units: readonly ReadingUnit[]) {
  const counts = new Map<number, number>();
  for (const unit of units) {
    const reference = catechismReference(unit.body);
    if (!reference) continue;
    const number = Number(reference.slice(1));
    counts.set(number, (counts.get(number) ?? 0) + 1);
  }
  const missing = Array.from(
    { length: CATECHISM_PARAGRAPH_COUNT },
    (_, index) => index + 1,
  ).filter((number) => !counts.has(number));
  const duplicates = [...counts.entries()]
    .filter(([, count]) => count > 1)
    .map(([number]) => number)
    .sort((a, b) => a - b);
  return {
    expected: CATECHISM_PARAGRAPH_COUNT,
    present: counts.size,
    missing,
    duplicates,
    complete: missing.length === 0 && duplicates.length === 0,
  };
}
