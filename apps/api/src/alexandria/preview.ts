import { acquireDocument } from './acquire';
import { parseSourceHtml } from './adapters';

import { parseEpub, EPUB_PARSER_VERSION } from './epub';

export const PARSER_VERSION = 'html-v1';

/** Preview bounded plain text, never executable source markup. */
export async function previewEdition(url: string) {
  const original = await acquireDocument(url);
  const parsed = await parseDocument(original);
  return {
    url: original.url,
    sourceId: original.sourceId,
    sha256: original.sha256,
    parserVersion: parsed.parserVersion,
    unitCount: parsed.units.length,
    sample: parsed.units.slice(0, 8).map(unit => ({
      reference: unit.reference,
      body: unit.body.slice(0, 1200),
    })),
  };
}

export async function parseDocument(original: Awaited<ReturnType<typeof acquireDocument>>) {
  if (original.html === null) return { units: await parseEpub(original.bytes), parserVersion: EPUB_PARSER_VERSION };
  return { ...await parseSourceHtml(original.url, original.html), parserVersion: PARSER_VERSION };
}
