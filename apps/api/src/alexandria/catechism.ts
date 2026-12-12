import type { ReadingUnit } from "./normalize";

/** Recognize explicit numbered Catechism paragraphs, not index ranges. */
export function catechismReference(body: string): string | undefined {
  const match = /^\s*(?:§\s*)?(\d{1,4})[.]\s+(?=\S)/u.exec(body);
  if (!match) return undefined;
  const number = Number(match[1]);
  return number >= 1 && number <= 2865 ? "§" + number : undefined;
}

export function applyCatechismReferences(units: ReadingUnit[]): ReadingUnit[] {
  const seen = new Set<string>();
  const hierarchy: string[] = [];
  return units.map((unit) => {
    const reference = catechismReference(unit.body);
    if (!reference) {
      const level = catechismHeadingLevel(unit.body);
      if (level === undefined) return unit;
      hierarchy.length = Math.min(hierarchy.length, level);
      hierarchy[level] = unit.body.trim();
      return {
        ...unit,
        reference: hierarchy.filter(Boolean).join(" / ").slice(0, 256),
      };
    }
    if (seen.has(reference)) return unit;
    seen.add(reference);
    return { ...unit, reference };
  });
}

/** Classify explicit Portuguese headings without changing reading text. */
export function catechismHeadingLevel(body: string): number | undefined {
  const text = body.trim().normalize("NFC");
  if (text.length > 240 || /\n/.test(text)) return undefined;
  if (
    /^(?:(?:PRIMEIRA|SEGUNDA|TERCEIRA|QUARTA) PARTE|PARTE\s+[IVX\d]+)\b/iu.test(
      text,
    )
  )
    return 0;
  if (
    /^(?:(?:PRIMEIRA|SEGUNDA) SEC[ÇC][ÃA]O|SEC[ÇC][ÃA]O\s+[IVX\d]+)\b/iu.test(
      text,
    )
  )
    return 1;
  if (/^CAP[ÍI]TULO\s+(?:[IVX]+|\d+|PRIMEIRO|SEGUNDO|TERCEIRO)\b/iu.test(text))
    return 2;
  if (/^ARTIGO\s+\d+\b/iu.test(text)) return 3;
  return undefined;
}
