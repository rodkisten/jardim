import { applyCatechismReferences } from './catechism';
import { removeVaticanNavigation } from './vatican-cleanup';
import { parseHtml } from './html';
import { identifySource } from './sources';

const roots: Record<string, readonly string[]> = {
  vatican: ['.documento', '.document', '.text', 'article', 'main', 'body'],
  didasteia: ['.entry-content', 'article', 'main'],
  wikisource: ['.mw-parser-output'],
  gutenberg: ['#pg-body', 'main', 'body'],
};

/** Parse an already acquired document; fetching and licensing are separate concerns. */
export async function parseSourceHtml(url: string, html: string) {
  const source = identifySource(url);
  if (!source || !source.formats.includes('html')) {
    throw new Error('Unsupported HTML source');
  }
  if (html.length > 8_000_000) throw new Error('HTML exceeds import limit');
  if (source.id === 'vatican' && /\/(?:index(?:_[a-z]+)?|prima-pagina[^/]*)\.html?$/i.test(new URL(url).pathname)) {
    throw new Error('Catalog page: select a document or chapter instead');
  }
  for (const root of roots[source.id] ?? []) {
    const units = await parseHtml(html, root);
    if (units.length) {
      const catechism = source.id === 'vatican' && /\/archive\/cathechism_po\//i.test(new URL(url).pathname);
      const cleaned = source.id === 'vatican' ? removeVaticanNavigation(units) : units;
      if (!cleaned.length) continue;
      return { sourceId: source.id, root, units: catechism ? applyCatechismReferences(cleaned) : cleaned };
    }
  }
  throw new Error('No readable content found for source');
}
