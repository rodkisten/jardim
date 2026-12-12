import type { ReadingUnit } from "./normalize";

/** Remove repeated trailing site labels, not document text or copyright notices. */
export function removeVaticanNavigation(
  units: readonly ReadingUnit[],
): ReadingUnit[] {
  let end = units.length;
  while (end > 0 && /^A Santa Sé$/iu.test(units[end - 1]!.body.trim())) end--;
  if (units.length - end < 2) return [...units];
  return units.slice(0, end);
}
