/** Parse CSV exports, including quoted commas, escaped quotes and multiline fields. */
export function parseMediaCsv(input: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const text = input.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      if (quoted && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (quoted || !field) quoted = !quoted;
      else throw new Error('Invalid CSV quote');
    } else if (!quoted && char === ',') {
      row.push(field);
      field = '';
    } else if (!quoted && (char === '\n' || char === '\r')) {
      if (char === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      if (row.some(Boolean)) rows.push(row);
      row = [];
      field = '';
    } else field += char;
  }
  if (quoted) throw new Error('Unclosed CSV quote');
  row.push(field);
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

export interface MediaExportRecord {
  provider: 'imdb' | 'netflix';
  title: string;
  date: string;
  externalId?: string;
  rating?: number;
  kind: 'rating' | 'list' | 'view';
}

export function parseMediaExport(input: string, provider: MediaExportRecord['provider']): MediaExportRecord[] {
  const [header, ...rows] = parseMediaCsv(input);
  if (!header) return [];
  const columns = header.map(value => value.trim().toLowerCase());
  const titleIndex = columns.indexOf('title');
  const idIndex = columns.indexOf('const');
  const ratingIndex = columns.indexOf('your rating');
  const dateIndex = columns.indexOf(provider === 'netflix' ? 'date' : ratingIndex >= 0 ? 'date rated' : 'created');
  if (titleIndex < 0 || dateIndex < 0 || (provider === 'imdb' && idIndex < 0)) throw new Error('Unsupported media CSV headers');
  return rows.flatMap<MediaExportRecord>(row => {
    const title = row[titleIndex]?.trim();
    const date = row[dateIndex]?.trim();
    if (!title || !date) return [];
    if (provider === 'netflix') return [{ provider, title, date, kind: 'view' } satisfies MediaExportRecord];
    const externalId = row[idIndex]?.trim();
    if (!externalId || !/^tt\d+$/.test(externalId)) return [];
    const rating = Number(row[ratingIndex]);
    return [{ provider, title, date, externalId, kind: ratingIndex >= 0 ? 'rating' : 'list', ...(Number.isInteger(rating) && rating >= 1 && rating <= 10 ? { rating } : {}) } satisfies MediaExportRecord];
  });
}
