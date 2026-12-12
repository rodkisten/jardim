export function bookSlug(book: string): string {
  return book
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, "-");
}

export function biblePath(
  book?: string,
  chapter?: number,
  verses?: string,
): string {
  return ["/fe/biblia", book && bookSlug(book), chapter, verses]
    .filter(Boolean)
    .join("/");
}

export function parseVerseRange(value: string): [number, number] | undefined {
  if (!/^\d{1,3}(-\d{1,3})?$/.test(value)) return;
  const [start, end = start] = value.split("-").map(Number);
  if (start > 0 && end >= start) return [start, end];
}
