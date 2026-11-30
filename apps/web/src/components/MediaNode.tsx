import { moveBlockTo } from '../utils/block-operations';
import { DropdownMenu } from 'radix-ui';
import { MoreHorizontal, Trash2, GripVertical } from 'lucide-react';
import { mediaMarker, mediaMarkerId, mediaMarkerPlacement } from '../utils/markdown-media';
import { createContext, useContext, useEffect, useState } from 'react';
import { Node, mergeAttributes } from '@tiptap/core';
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react';
import type { ComposerAttachment } from '../utils/composer-store';
export const MediaContext = createContext<ComposerAttachment[]>([]);
function MediaView({ node, deleteNode, updateAttributes, editor, getPos }: NodeViewProps) {
  const attachments = useContext(MediaContext),
    attachment = attachments.find((a) => a.id === node.attrs.id);
  const [url, setUrl] = useState('');
  const [original, setOriginal] = useState(false);
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    setOriginal(false);
    setBroken(false);
  }, [attachment?.blob]);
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
  const move = (direction: number) => {
    const pos = getPos();
    if (typeof pos !== 'number') return;
    editor.state.doc.forEach((_node, offset, index) => {
      if (offset === pos) moveBlockTo(editor, index, index + direction);
    });
  };
  const alignment =
    node.attrs.align === 'left' ? 'mr-auto' : node.attrs.align === 'right' ? 'ml-auto' : 'mx-auto';
  const width =
    node.attrs.size === 'small'
      ? 'max-w-48'
      : node.attrs.size === 'medium'
        ? 'max-w-sm'
        : 'max-w-full';
  return (
    <NodeViewWrapper className="my-3 min-w-0 max-w-full" contentEditable={false}>
      <div className={alignment + ' ' + width + ' overflow-hidden rounded-lg'}>
        <div className="mb-1 flex items-center justify-between gap-2 font-sans text-xs text-muted-foreground">
          <button
            type="button"
            draggable
            data-drag-handle
            aria-label="Arrastar mídia"
            className="shrink-0 cursor-grab rounded p-2 active:cursor-grabbing"
          >
            <GripVertical className="size-4" />
          </button>
          <span className="min-w-0 flex-1 truncate">
            {attachment?.name ?? 'Anexo indisponível'}
          </span>
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button
                type="button"
                className="shrink-0 rounded p-2 hover:bg-muted"
                aria-label="Opções da mídia"
              >
                <MoreHorizontal className="size-4" />
              </button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                collisionPadding={12}
                className="z-50 min-w-44 rounded-xl border border-border bg-card p-1 font-sans text-sm text-foreground shadow-xl"
              >
                <DropdownMenu.Label className="px-2 py-1 text-xs text-muted-foreground">
                  Alinhamento
                </DropdownMenu.Label>
                <DropdownMenu.RadioGroup
                  value={node.attrs.align}
                  onValueChange={(align) => updateAttributes({ align })}
                >
                  {(['left', 'center', 'right'] as const).map((align) => (
                    <DropdownMenu.RadioItem
                      key={align}
                      value={align}
                      className="rounded px-3 py-2 outline-none focus:bg-muted data-[state=checked]:text-primary"
                    >
                      {align === 'left' ? 'Esquerda' : align === 'right' ? 'Direita' : 'Centro'}
                    </DropdownMenu.RadioItem>
                  ))}
                </DropdownMenu.RadioGroup>
                <DropdownMenu.Separator className="my-1 h-px bg-border" />
                <DropdownMenu.Label className="px-2 py-1 text-xs text-muted-foreground">
                  Tamanho
                </DropdownMenu.Label>
                <DropdownMenu.RadioGroup
                  value={node.attrs.size}
                  onValueChange={(size) => updateAttributes({ size })}
                >
                  {(['small', 'medium', 'full'] as const).map((size) => (
                    <DropdownMenu.RadioItem
                      key={size}
                      value={size}
                      className="rounded px-3 py-2 outline-none focus:bg-muted data-[state=checked]:text-primary"
                    >
                      {size === 'small' ? 'Pequeno' : size === 'medium' ? 'Médio' : 'Grande'}
                    </DropdownMenu.RadioItem>
                  ))}
                </DropdownMenu.RadioGroup>
                <DropdownMenu.Separator className="my-1 h-px bg-border" />
                <DropdownMenu.Item
                  onSelect={() => move(-1)}
                  className="rounded px-3 py-2 outline-none focus:bg-muted"
                >
                  Mover para cima
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  onSelect={() => move(1)}
                  className="rounded px-3 py-2 outline-none focus:bg-muted"
                >
                  Mover para baixo
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  onSelect={deleteNode}
                  className="flex items-center gap-2 rounded px-3 py-2 text-destructive outline-none focus:bg-muted"
                >
                  <Trash2 className="size-4" /> Remover bloco
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>
        {url &&
          attachment &&
          (attachment.blob.type.startsWith('image/') ? (
            broken ? (
              <p role="status" className="p-3 text-xs text-muted-foreground">
                Prévia indisponível. O arquivo foi preservado.
              </p>
            ) : (
              <img
                src={url}
                alt={attachment.name}
                onError={() => {
                  if (!original && attachment.original) setOriginal(true);
                  else setBroken(true);
                }}
                className="w-full rounded-lg object-contain"
              />
            )
          ) : attachment.blob.type.startsWith('video/') ? (
            <video src={url} controls playsInline className="w-full" />
          ) : (
            <audio src={url} controls className="w-full" />
          ))}
        <div
          className="flex items-center justify-center gap-1 font-sans text-xs text-muted-foreground"
          role="group"
          aria-label="Largura da mídia"
        >
          {(['small', 'medium', 'full'] as const).map((size, index) => (
            <button
              key={size}
              type="button"
              aria-label={['Largura pequena', 'Largura média', 'Largura total'][index]}
              aria-pressed={node.attrs.size === size}
              onClick={() => updateAttributes({ size })}
              className="rounded px-3 py-2 aria-pressed:bg-muted aria-pressed:text-primary"
            >
              {['P', 'M', 'G'][index]}
            </button>
          ))}
        </div>
        <input
          aria-label="Legenda da mídia"
          placeholder="Adicionar legenda…"
          value={node.attrs.caption ?? ''}
          maxLength={500}
          onChange={(event) => updateAttributes({ caption: event.target.value })}
          className="mt-1 w-full bg-transparent px-2 py-2 text-center font-sans text-base text-muted-foreground outline-none focus:bg-muted/30"
        />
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
    return {
      id: { default: null },
      align: { default: 'center' },
      size: { default: 'full' },
      caption: { default: '' },
    };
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
    return helpers.createNode('jardimMedia', {
      id: token.id,
      align: token.align ?? 'center',
      size: token.size ?? 'full',
      caption: token.caption ?? '',
    });
  },
  renderMarkdown(node) {
    return (
      mediaMarker(String(node.attrs?.id), {
        align: node.attrs?.align,
        size: node.attrs?.size,
        caption: node.attrs?.caption,
      }) + '\n\n'
    );
  },
  addNodeView() {
    return ReactNodeViewRenderer(MediaView);
  },
});
