import { mediaMarker, mediaMarkerId, mediaMarkerPlacement } from '../utils/markdown-media';
import { createContext, useContext, useEffect, useState } from 'react';
import { Node, mergeAttributes } from '@tiptap/core';
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react';
import type { ComposerAttachment } from '../utils/composer-store';
export const MediaContext = createContext<ComposerAttachment[]>([]);
function MediaView({ node, deleteNode, updateAttributes }: NodeViewProps) {
  const attachments = useContext(MediaContext),
    attachment = attachments.find((a) => a.id === node.attrs.id);
  const [url, setUrl] = useState('');
  const [original, setOriginal] = useState(false);
  const [broken, setBroken] = useState(false);
  useEffect(() => { setOriginal(false); setBroken(false); }, [attachment?.blob]);
  const previewBlob = original && attachment?.original ? attachment.original : attachment?.blob;
  useEffect(() => {
    if (!previewBlob) {
      setUrl('');
      return;
    }
    const next = URL.createObjectURL(previewBlob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [previewBlob]);
  const alignment = node.attrs.align === 'left' ? 'mr-auto' : node.attrs.align === 'right' ? 'ml-auto' : 'mx-auto';
  const width = node.attrs.size === 'small' ? 'max-w-48' : node.attrs.size === 'medium' ? 'max-w-sm' : 'max-w-full';
  return (
    <NodeViewWrapper className="my-3 min-w-0 max-w-full" contentEditable={false}>
      <div className={alignment + ' ' + width + ' overflow-hidden rounded-xl border border-border bg-card p-2'}>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span>{attachment?.name ?? 'Anexo indisponível'}</span>
        <button type="button" onClick={deleteNode}>
          Remover bloco
        </button>
      </div>
      {url &&
        attachment &&
        (attachment.blob.type.startsWith('image/') ? (
          broken ? <p role="status" className="p-3 text-xs text-muted-foreground">Prévia indisponível. O arquivo foi preservado.</p> : <img src={url} alt={attachment.name} onError={() => { if (!original && attachment.original) setOriginal(true); else setBroken(true); }} className="max-h-72 w-full object-contain" />
        ) : attachment.blob.type.startsWith('video/') ? (
          <video src={url} controls playsInline className="w-full" />
        ) : (
          <audio src={url} controls className="w-full" />
        ))}
      <div className="mt-2 flex flex-wrap items-center gap-1 border-t border-border pt-2 text-xs">
        <span className="text-muted-foreground">Posição</span>
        {(['left', 'center', 'right'] as const).map((align) => (
          <button key={align} type="button" aria-pressed={node.attrs.align === align} className="rounded px-2 py-1 aria-pressed:bg-primary aria-pressed:text-primary-foreground" onClick={() => updateAttributes({ align })}>{align === 'left' ? 'Esquerda' : align === 'right' ? 'Direita' : 'Centro'}</button>
        ))}
        <select aria-label="Tamanho da imagem" className="ml-auto rounded border border-border bg-card p-1 text-base" value={node.attrs.size} onChange={(event) => updateAttributes({ size: event.target.value })}>
          <option value="small">P</option><option value="medium">M</option><option value="full">Grande</option>
        </select>
      </div>
      </div>
    </NodeViewWrapper>
  );
}
export const MediaNode = Node.create({
  name: 'jardimMedia',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes() {
    return { id: { default: null }, align: { default: 'center' }, size: { default: 'full' } };
  },
  parseHTML() {
    return [{ tag: 'div[data-jardim-media]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-jardim-media': '' })];
  },
  markdownTokenizer: {
    name: 'jardimMedia',
    level: 'block',
    start(src) {
      return src.indexOf('![Anexo](jardim-media:');
    },
    tokenize(src) {
      const raw = src.split('\n')[0];
      const id = mediaMarkerId(raw);
      return id ? { type: 'jardimMedia', raw, id, ...mediaMarkerPlacement(raw) } : undefined;
    },
  },
  parseMarkdown(token, helpers) {
    return helpers.createNode('jardimMedia', { id: token.id, align: token.align ?? 'center', size: token.size ?? 'full' });
  },
  renderMarkdown(node) {
    return mediaMarker(String(node.attrs?.id), { align: node.attrs?.align, size: node.attrs?.size }) + '\n\n';
  },
  addNodeView() {
    return ReactNodeViewRenderer(MediaView);
  },
});
