import { Node, mergeAttributes } from '@tiptap/core';
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react';
import { CulturalCard } from './CulturalCard';
import { Plugin } from '@tiptap/pm/state';
import { safeWebUrl } from '../utils/link-preview';
import { LinkCard } from './LinkPreviews';
import { embedUrl, culturalLink } from '../utils/cultural-link';

const prefix = '![Embed](jardim-embed:';
export const culturalMarker = (url: string) => prefix + encodeURIComponent(url) + ')';

function markerUrl(line: string): string | undefined {
  const match = /^!\[Embed\]\(jardim-embed:([^)]+)\)$/.exec(line.trim());
  if (!match) return undefined;
  try {
    const url = decodeURIComponent(match[1]);
    return safeWebUrl(url)?.href;
  } catch {
    return undefined;
  }
}

export function SocialPreview({ href, mode }: { href: string; mode?: unknown }) {
  const url = safeWebUrl(href);
  if (!url) return null;
  if (mode === 'link') return <a href={url.href} target="_blank" rel="noopener noreferrer" className="break-all text-primary underline">{url.href}</a>;
  if (mode !== 'card' && culturalLink(url.href)) return <CulturalCard value={url.href} />;
  return <LinkCard value={url.href} />;
}

function EmbedView({ node, deleteNode, updateAttributes }: NodeViewProps) {
  const url = String(node.attrs.href ?? '');
  const mode = String(node.attrs.mode ?? 'embed');
  return (
    <NodeViewWrapper className="jardim-embed my-3 max-w-full" contentEditable={false}>
      <div className="flex items-center gap-2 font-sans">
        <span data-drag-handle className="cursor-grab p-2">⠿</span>
        <select aria-label="Exibição do link" className="rounded border border-border bg-background p-1 text-base" value={mode} onChange={(event) => updateAttributes({ mode: event.target.value })}>
          <option value="link">Link</option>
          <option value="card">Card</option>
          <option value="embed" disabled={!embedUrl(url)}>Embed</option>
        </select>
      </div>
      <SocialPreview href={url} mode={mode} />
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
    return { href: { default: '' }, mode: { default: 'embed' } };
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
      const href = markerUrl(raw.replace(/\|(link|card|embed)\)$/, ')'));
      const mode = /\|(link|card|embed)\)$/.exec(raw)?.[1] ?? 'embed';
      return href ? { type: 'jardimCulturalEmbed', raw, href, mode } : undefined;
    },
  },
  parseMarkdown(token, helpers) {
    return helpers.createNode('jardimCulturalEmbed', { href: token.href, mode: token.mode });
  },
  renderMarkdown(node) {
    return culturalMarker(String(node.attrs?.href ?? '')).replace(/\)$/, '|' + String(node.attrs?.mode ?? 'embed') + ')') + '\n\n';
  },
  renderText({ node }) {
    return String(node.attrs.href ?? '');
  },
  addProseMirrorPlugins() {
    return [new Plugin({
      props: {
        handlePaste: (view, event) => {
          const text = event.clipboardData?.getData('text/plain').trim() ?? '';
          if (!/^https?:\/\/\S+$/i.test(text) || view.state.selection.$from.parent.type.spec.code || event.clipboardData?.files.length) return false;
          const url = safeWebUrl(text);
          if (!url) return false;
          return this.editor.commands.insertContent({
            type: this.name,
            attrs: { href: url.href, mode: embedUrl(url.href) ? 'embed' : 'card' },
          });
        },
      },
    })];
  },
  addNodeView() {
    return ReactNodeViewRenderer(EmbedView);
  },
});
