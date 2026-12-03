export const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

export function commandScore(value: string, query: string) {
  const text = normalize(value);
  if (!query) return 1;
  if (text.startsWith(query)) return 100;
  if (text.includes(query)) return 70;
  let cursor = 0;
  for (const char of text) if (char === query[cursor]) cursor++;
  return cursor === query.length ? 20 : 0;
}
