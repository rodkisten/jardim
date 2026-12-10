import { acquireDocument } from './acquire';
import { identifySource } from './sources';

export type Candidate = { url: string; title: string; format: 'html' | 'pdf' | 'epub' };

/** Discover same-provider links, never crawl or import them implicitly. */
export async function discoverWorks(url: string) {
  const original = await acquireDocument(url);
  if (original.html === null) throw new Error('Expected HTML catalog');
  const items = new Map<string, Candidate>();
  const rewriter = new HTMLRewriter().on('a[href]', {
    element(element) {
      const href = element.getAttribute('href');
      if (!href) return;
      let target: URL;
      try {
        target = new URL(href, original.url);
        target.hash = '';
        if (identifySource(target.href)?.id !== original.sourceId) return;
      } catch { return; }
      if (target.href === original.url || items.has(target.href) || items.size >= 200) return;
      const format = target.pathname.endsWith('.pdf') ? 'pdf' : target.pathname.endsWith('.epub') ? 'epub' : 'html';
      const item: Candidate = { url: target.href, title: element.getAttribute('title') || '', format };
      items.set(target.href, item);
    },
  });
  await rewriter.transform(new Response(original.html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })).arrayBuffer();
  return { url: original.url, sourceId: original.sourceId, items: [...items.values()] };
}
