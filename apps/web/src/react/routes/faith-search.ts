export function validateFaithSearch(search: Record<string, unknown>): {
  view?: string;
  date?: string;
  reading?: number;
  work?: string;
} {
  const view = typeof search.view === "string" ? search.view : undefined;
  return {
    view,
    date: typeof search.date === "string" ? search.date : undefined,
    work:
      (view === "library" || view === "scripture") &&
      typeof search.work === "string"
        ? search.work.trim().slice(0, 128) || undefined
        : undefined,
    reading:
      typeof search.reading === "number" &&
      Number.isInteger(search.reading) &&
      search.reading >= 0
        ? search.reading
        : undefined,
  };
}
