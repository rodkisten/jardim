import { expect, test } from 'vitest';
import { parseMediaCsv, parseMediaExport } from '../packages/capture/src/media-csv';

test('parses BOM, CRLF, quoted commas, escaped quotes and multiline fields', () => {
  expect(parseMediaCsv('\uFEFFTitle,Date\r\n"A, ""B""\nC",2026-01-01\r\n')).toEqual([
    ['Title', 'Date'], ['A, "B"\nC', '2026-01-01'],
  ]);
  expect(() => parseMediaCsv('"unfinished')).toThrow();
});

test('normalizes IMDb ratings and ignores invalid IDs', () => {
  expect(parseMediaExport('Const,Your Rating,Date Rated,Title\ntt1234567,9,2026-01-01,Example\ninvalid,7,2026-01-01,Other', 'imdb')).toEqual([
    { provider: 'imdb', title: 'Example', date: '2026-01-01', externalId: 'tt1234567', kind: 'rating', rating: 9 },
  ]);
});

test('normalizes IMDb lists and Netflix viewing history', () => {
  expect(parseMediaExport('Const,Created,Title\ntt1234567,2026-01-01,Example', 'imdb')[0].kind).toBe('list');
  expect(parseMediaExport('Title,Date\n"Series, Episode 1",12/1/26', 'netflix')).toEqual([
    { provider: 'netflix', title: 'Series, Episode 1', date: '12/1/26', kind: 'view' },
  ]);
  expect(() => parseMediaExport('Unknown,Date\nExample,2026-01-01', 'netflix')).toThrow();
});
