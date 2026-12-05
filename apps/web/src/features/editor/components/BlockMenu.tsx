import { useEffect, useState } from 'react';
import type { Editor } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import { Button } from '@rodkisten/girassol/react';
import { ArrowUp, ArrowDown, Copy, Trash2, Plus, MoreHorizontal, ImagePlus } from 'lucide-react';
import { DropdownMenu, Popover } from 'radix-ui';
import { embedUrl } from '../../../utils/cultural-link';
import { safeWebUrl } from '../../../utils/link-preview';
import { editBlock } from '../../../utils/block-operations';
import type { ComposerAttachment } from '../../../utils/composer-store';
export function BlockMenu({
  editor,
  attachments,
  onPhoto,
}: {
  editor: Editor;
  attachments: ComposerAttachment[];
  onPhoto?: () => void;
}) {
  const [manual, setManual] = useState(false),
    [filter, setFilter] = useState(''),
    [index, setIndex] = useState(0);
  const slash = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      if (!e || !e.isEditable || !e.state.selection.empty) return null;
      const p = e.state.selection.$from;
      if (!p.parent.isTextblock || p.parent.type.name === 'codeBlock') return null;
      const text = p.parent.textBetween(0, p.parentOffset);
      const match = text.match(/^\/([^\s/]*)$/);
      return match ? { query: match[1], from: p.start(), to: p.pos } : null;
    },
  });
  const query = manual ? filter : (slash?.query ?? '');
  const gardenTemplates = [
    {label:'Garden · Métrica', block:{type:'metric',title:'Métrica',value:12}},
    {label:'Garden · Progresso', block:{type:'progress',title:'Progresso',value:50,max:100}},
    {label:'Garden · Gráfico', block:{type:'chart',title:'Gráfico',variant:'bar',data:[{label:'A',value:10},{label:'B',value:20}]}},
    {label:'Garden · Reflexão', block:{type:'reflection',title:'Reflexão',content:'Escreva aqui'}},
    {label:'Garden · Calendário', block:{type:'calendar',month:new Date().toISOString().slice(0,7),events:[]}},
  ];
  const entries = [
    ...gardenTemplates.map(({label,block}) => ({label,run:()=>editor.chain().focus().insertContent({type:'codeBlock',attrs:{language:'garden'},content:[{type:'text',text:JSON.stringify({version:1,id:crypto.randomUUID(),...block},null,2)}]}).run()})),
    { label: 'Texto', run: () => editor.chain().focus().setParagraph().run() },
    { label: 'Título 1', run: () => editor.chain().focus().setHeading({ level: 1 }).run() },
    { label: 'Título 2', run: () => editor.chain().focus().setHeading({ level: 2 }).run() },
    { label: 'Título 3', run: () => editor.chain().focus().setHeading({ level: 3 }).run() },
    { label: 'Lista', run: () => editor.chain().focus().toggleBulletList().run() },
    { label: 'Lista numerada', run: () => editor.chain().focus().toggleOrderedList().run() },
    { label: 'Checklist', run: () => editor.chain().focus().toggleTaskList().run() },
    { label: 'Citação', run: () => editor.chain().focus().toggleBlockquote().run() },
    { label: 'Código snippet', run: () => editor.chain().focus().setCodeBlock().run() },
    {
      label: 'Tabela',
      run: () =>
        editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
    },
    {
      label: 'Mermaid diagrama',
      run: () =>
        editor
          .chain()
          .focus()
          .insertContent({
            type: 'codeBlock',
            attrs: { language: 'mermaid' },
            content: [{ type: 'text', text: 'flowchart TD\n  A --> B' }],
          })
          .run(),
    },
    {
      label: 'Fórmula matemática KaTeX',
      run: () =>
        editor
          .chain()
          .focus()
          .insertContent({
            type: 'codeBlock',
            attrs: { language: 'math' },
            content: [{ type: 'text', text: 'E = mc^2' }],
          })
          .run(),
    },
    {
      label: 'Link, card ou embed',
      run: () => {
        const value = prompt('Cole o endereço do link');
        const link = value && safeWebUrl(value);
        if (!link) return false;
        return editor
          .chain()
          .focus()
          .insertContent({
            type: 'jardimCulturalEmbed',
            attrs: { href: link.href, mode: embedUrl(link.href) ? 'embed' : 'card' },
          })
          .run();
      },
    },
    { label: 'Separador', run: () => editor.chain().focus().setHorizontalRule().run() },
    ...(onPhoto ? [{ label: 'Foto do dispositivo', run: onPhoto }] : []),
    ...attachments
      .filter((a) => a.id)
      .map((a) => ({
        label: 'Anexo: ' + a.name,
        run: () =>
          editor
            .chain()
            .focus()
            .insertContent({ type: 'jardimMedia', attrs: { id: a.id } })
            .run(),
      })),
  ].filter((x) => x.label.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  const [dismissed, setDismissed] = useState<string | null>(null);
  const slashKey = slash ? slash.from + ':' + slash.to + ':' + slash.query : null;
  useEffect(() => {
    if (!slashKey) setDismissed(null);
  }, [slashKey]);
  const open = manual || (!!slash && slashKey !== dismissed);
  function choose(i: number) {
    const entry = entries[i];
    if (!entry) return;
    if (slash && !manual)
      editor.chain().focus().deleteRange({ from: slash.from, to: slash.to }).run();
    entry.run();
    setManual(false);
    setFilter('');
    setIndex(0);
  }
  useEffect(() => {
    setIndex(0);
  }, [query]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (!editor.view.dom.contains(e.target as globalThis.Node)) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        setIndex((i) =>
          Math.max(0, Math.min(entries.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))),
        );
      } else if (e.key === 'Enter' && entries.length) {
        e.preventDefault();
        e.stopPropagation();
        choose(index);
      } else if (e.key === 'Escape') {
        setManual(false);
        e.preventDefault();
        e.stopPropagation();
        setDismissed(slashKey);
      }
    };
    editor.view.dom.addEventListener('keydown', key, true);
    return () => editor.view.dom.removeEventListener('keydown', key, true);
  });
  return (
    <div className="relative min-w-0">
      <Popover.Root
        open={open}
        onOpenChange={(next) => {
          setManual(next);
          if (!next) setDismissed(slashKey);
        }}
      >
        <div className="flex flex-wrap items-center gap-1">
          <Popover.Anchor asChild>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setManual((v) => !v);
                setFilter('');
              }}
            >
              <Plus className="size-4" /> <span className="hidden sm:inline">Inserir</span>
            </Button>
          </Popover.Anchor>
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <Button type="button" variant="ghost" size="sm" aria-label="Opções do bloco">
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                sideOffset={6}
                align="start"
                className="z-[100] min-w-44 rounded-xl border border-border bg-card p-1 shadow-xl"
              >
                {(
                  [
                    { action: 'up', Icon: ArrowUp, label: 'Mover acima' },
                    { action: 'down', Icon: ArrowDown, label: 'Mover abaixo' },
                    { action: 'duplicate', Icon: Copy, label: 'Duplicar bloco' },
                    { action: 'delete', Icon: Trash2, label: 'Excluir bloco' },
                  ] as const
                ).map(({ action, Icon, label }) => (
                  <DropdownMenu.Item
                    key={action}
                    className="flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm outline-none focus:bg-muted"
                    onSelect={() => {
                      if (action !== 'delete' || confirm('Excluir bloco?'))
                        editBlock(editor, action);
                    }}
                  >
                    <Icon className="size-4" />
                    {label}
                  </DropdownMenu.Item>
                ))}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
          {onPhoto && (
            <Button type="button" size="sm" variant="ghost" onClick={onPhoto}>
              <ImagePlus className="size-4" /> Foto aqui
            </Button>
          )}
        </div>
        <Popover.Portal>
          <Popover.Content
            collisionPadding={12}
            sideOffset={6}
            align="start"
            onOpenAutoFocus={(event) => event.preventDefault()}
            onCloseAutoFocus={(event) => event.preventDefault()}
            className="z-[100] max-h-[min(50dvh,var(--radix-popover-content-available-height))] w-[min(85vw,22rem)] overflow-auto rounded-xl border border-border bg-card p-1 shadow-xl"
            role="group"
            aria-label="Inserir bloco"
          >
            {manual && (
              <input
                className="w-full rounded border border-border bg-background p-2 text-base"
                placeholder="Buscar bloco"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                autoCapitalize="none"
              />
            )}
            {entries.map((entry, i) => (
              <button
                key={entry.label}
                type="button"
                className={
                  'block w-full rounded p-2 text-left text-sm ' + (i === index ? 'bg-muted' : '')
                }
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(i)}
              >
                {entry.label}
              </button>
            ))}
            {!entries.length && <p className="p-2 text-sm">Nenhum bloco encontrado.</p>}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
