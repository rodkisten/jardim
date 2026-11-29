import { Node, mergeAttributes } from '@tiptap/core';
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react';
import { CulturalCard } from './CulturalCard';
import { culturalLink } from '../utils/cultural-link';

const prefix = '![Embed](jardim-embed:';
export const culturalMarker = (url: string) => prefix + encodeURIComponent(url) + ')';

function markerUrl(line: string): string | undefined {
  const match = /^!\[Embed\]\(jardim-embed:([^)]+)\)$/.exec(line.trim());
  if (!match) return undefined;
  try {
    const url = decodeURIComponent(match[1]);
    return culturalLink(url)?.href;
  } catch {
    return undefined;
  }
}

function EmbedView({ node, deleteNode }: NodeViewProps) {
  const url = String(node.attrs.href ?? '');
  const link = culturalLink(url);
  return (
    <NodeViewWrapper className="jardim-embed my-3 max-w-full" contentEditable={false}>
      {link ? <CulturalCard value={link.href} /> : <p>Embed indisponível.</p>}
      <button type="button" className="mt-1 rounded px-2 py-1 text-xs text-muted-foreground hover:bg-muted" onClick={deleteNode}>
        Remover embed
      </button>
    </NodeViewWrapper>
  );
}

export const CulturalEmbedNode = Node.create({
  name: 'jardimCulturalEmbed',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes() {
    return { href: { default: '' } };
  },
  parseHTML() {
    return [{ tag: 'div[data-jardim-embed]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-jardim-embed': '' })];
  },
  markdownTokenizer: {
    name: 'jardimCulturalEmbed',
    level: 'block',
    start(source) {
      return source.indexOf(prefix);
    },
    tokenize(source) {
      const raw = source.split('\n')[0];
      const href = markerUrl(raw);
      return href ? { type: 'jardimCulturalEmbed', raw, href } : undefined;
    },
  },
  parseMarkdown(token, helpers) {
    return helpers.createNode('jardimCulturalEmbed', { href: token.href });
  },
  renderMarkdown(node) {
    return culturalMarker(String(node.attrs?.href ?? '')) + '\n\n';
  },
  addNodeView() {
    return ReactNodeViewRenderer(EmbedView);
  },
});
