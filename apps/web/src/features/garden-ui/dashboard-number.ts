/** Parse a finite pt-BR dashboard value without accepting malformed grouping. */
export function parseDashboardNumber(input: string): number | null {
  const value = input.trim();
  if (!/^[+-]?(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d+)?$/.test(value)) return null;
  const number = Number(value.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(number) ? number : null;
}
