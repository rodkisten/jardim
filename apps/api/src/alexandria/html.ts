import { decodeHTML } from 'entities';
import { normalizeBlocks, type SourceBlock } from './normalize';

const BLOCKS = 'h1,h2,h3,h4,h5,h6,p,li,blockquote,pre';
const EXCLUDED = 'script,style,nav,footer,aside,template,noscript,iframe,form';

/** Extract semantic blocks with the Workers streaming HTML parser. */
export async function parseHtml(html: string, root = 'body') {
  const blocks: SourceBlock[] = [];
  const active: { text: string; tag: string }[] = [];
  let heading = '';
  let section = 0;
  const rewriter = new HTMLRewriter()
    .on(EXCLUDED, { element(element) { element.remove(); } })
    .on(root + ' br', { element() { for (const block of active) block.text += '\n'; } })
    .on(BLOCKS.split(',').map(tag => root + ' ' + tag).join(','), {
      element(element) {
        const block = { text: '', tag: element.tagName };
        active.push(block);
        element.onEndTag(() => {
          active.pop();
          const text = decodeHTML(block.text).replace(/\u00a0/g, ' ').trim();
          if (!text || active.length) return;
          if (/^h[1-6]$/.test(block.tag)) {
            heading = text;
            section = 0;
          }
          section += 1;
          const reference = heading
            ? heading.slice(0, 220) + ' · ' + section
            : String(blocks.length + 1);
          blocks.push({ text, reference });
        });
      },
      text(chunk) {
        for (const block of active) block.text += chunk.text;
      },
    });
  await rewriter.transform(new Response(html, {
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  })).arrayBuffer();
  return normalizeBlocks(blocks);
}
