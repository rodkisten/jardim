import { acquireHtml } from './acquire';
import { parseSourceHtml } from './adapters';

export const PARSER_VERSION = 'html-v1';

/** Preview bounded plain text, never executable source markup. */
export async function previewEdition(url: string) {
  const original = await acquireHtml(url);
  const parsed = await parseSourceHtml(original.url, original.html);
  return {
    url: original.url,
    sourceId: original.sourceId,
    sha256: original.sha256,
    parserVersion: PARSER_VERSION,
    unitCount: parsed.units.length,
    sample: parsed.units.slice(0, 8).map(unit => ({
      reference: unit.reference,
      body: unit.body.slice(0, 1200),
    })),
  };
}
