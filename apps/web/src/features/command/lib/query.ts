// Only extract supported top-level directives; preserve quoted text and groups.
export const sources = [
  "Notas",
  "Acervo",
  "Alexandria",
  "Bíblia",
  "OCR",
  "Áudio",
  "Navegação",
] as const;
export type Source = (typeof sources)[number];
export type Filter = { key: "in" | "is"; value: string; not: boolean };
export const options = { in: sources, is: ["favorito"] } as const;
export function parseQuery(raw: string) {
  const tokens = raw.match(/(?:[^\s"()]|"(?:\\.|[^"\\])*"|\([^()]*\))+/g) ?? [];
  const filters: Filter[] = [];
  const words: string[] = [];
  for (const token of tokens) {
    const match = /^(-?)(in|is):(.+)$/i.exec(token);
    const key = match?.[2]?.toLowerCase() as Filter["key"] | undefined;
    const value =
      key && match
        ? options[key].find(
            (item) => item.toLowerCase() === match[3]?.toLowerCase(),
          )
        : undefined;
    if (key && value && match)
      filters.push({ key, value, not: match[1] === "-" });
    else words.push(token);
  }
  return {
    text: words.join(" ") + (words.length && /\s$/.test(raw) ? " " : ""),
    filters,
  };
}
export function serializeQuery(text: string, filters: Filter[]) {
  return [
    ...filters.map(
      (f) => (f.not ? "-" : "") + f.key + ":" + f.value.toLowerCase(),
    ),
    text,
  ]
    .filter(Boolean)
    .join(" ");
}
export function matchesFilters(
  filters: Filter[],
  source: Source,
  favorite: boolean,
) {
  return filters.every((f) => {
    const match =
      f.key === "in"
        ? source === f.value ||
          (f.value === "Acervo" &&
            (source === "Alexandria" || source === "Bíblia"))
        : favorite;
    return f.not ? !match : match;
  });
}
