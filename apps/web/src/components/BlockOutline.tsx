import { useState } from 'react';
import type { Editor } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import { TextSelection } from '@tiptap/pm/state';
import { DndContext, closestCenter, PointerSensor, KeyboardSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, useSortable, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ContextMenu, Dialog } from 'radix-ui';
import { GripVertical, ListTree, X } from 'lucide-react';
import { moveBlockTo } from '../utils/block-operations';
import { Button } from '@rodkisten/girassol/react';

type Block = { index: number; pos: number; type: string; label: string };

function SortableBlock({
  block,
  count,
  focus,
  move,
}: {
  block: Block;
  count: number;
  focus: (block: Block) => void;
  move: (from: number, to: number) => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: String(block.index) });
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger asChild>
        <div
          ref={setNodeRef}
          style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 10 : undefined }}
          className={'relative flex min-w-0 items-center gap-1 rounded-lg border p-1 ' + (isDragging ? 'border-primary bg-muted' : 'border-border/60')}
        >
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            className="touch-none rounded-md p-2 text-muted-foreground hover:bg-muted"
            aria-label={'Arrastar bloco ' + (block.index + 1)}
          >
            <GripVertical className="size-4" />
          </button>
          <button type="button" onClick={() => focus(block)} className="min-w-0 flex-1 py-1 text-left font-sans text-foreground">
            <span className="block truncate text-sm">{block.label}</span>
            <span className="block text-[11px] text-muted-foreground">{block.type}</span>
          </button>
        </div>
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content className="z-[100] min-w-44 rounded-xl border border-border bg-card p-1 shadow-xl">
          <ContextMenu.Item disabled={block.index === 0} onSelect={() => move(block.index, block.index - 1)}
            className="cursor-pointer rounded-md px-3 py-2 text-sm outline-none focus:bg-muted">Mover para cima</ContextMenu.Item>
          <ContextMenu.Item disabled={block.index === count - 1} onSelect={() => move(block.index, block.index + 1)}
            className="cursor-pointer rounded-md px-3 py-2 text-sm outline-none focus:bg-muted">Mover para baixo</ContextMenu.Item>
          <ContextMenu.Item disabled={block.index === 0} onSelect={() => move(block.index, 0)}
            className="cursor-pointer rounded-md px-3 py-2 text-sm outline-none focus:bg-muted">Mover para o início</ContextMenu.Item>
          <ContextMenu.Item disabled={block.index === count - 1} onSelect={() => move(block.index, count - 1)}
            className="cursor-pointer rounded-md px-3 py-2 text-sm outline-none focus:bg-muted">Mover para o fim</ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  );
}

export function BlockOutline({ editor }: { editor: Editor }) {
  const [open, setOpen] = useState(false);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const blocks = useEditorState({
    editor,
    selector: ({ editor: current }) => {
      if (!current) return [];
      const output: Block[] = [];
      current.state.doc.forEach((node, pos, index) => {
        output.push({
          index,
          pos,
          type: node.type.name,
          label: node.textContent.slice(0, 64) ||
            ({ jardimMedia: '📷 Imagem ou mídia', jardimCulturalEmbed: '🎵 Embed cultural', horizontalRule: 'Separador' } as Record<string, string>)[node.type.name] ||
            node.type.name,
        });
      });
      return output;
    },
  }) ?? [];
  const move = (from: number, to: number) => { moveBlockTo(editor, from, to); };
  const focus = (block: Block) => {
    editor.view.dispatch(editor.state.tr.setSelection(TextSelection.near(editor.state.doc.resolve(
      Math.min(block.pos + 1, editor.state.doc.content.size),
    ))).scrollIntoView());
    editor.view.focus();
  };
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild><Button type="button" size="sm" variant="ghost" aria-label="Organizar blocos">
        <ListTree className="size-4" /> <span className="hidden sm:inline">Organizar · {blocks.length}</span>
      </Button></Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[90] bg-black/50" />
        <Dialog.Content className="fixed inset-x-3 bottom-3 z-[91] mx-auto max-h-[75dvh] max-w-lg overflow-y-auto rounded-2xl border border-border bg-card p-3 shadow-xl">
          <div className="mb-3 flex items-center justify-between"><Dialog.Title className="text-sm font-semibold">Organizar blocos</Dialog.Title><Dialog.Close asChild><Button type="button" variant="ghost" size="icon" aria-label="Fechar"><X className="size-4" /></Button></Dialog.Close></div>
          <Dialog.Description className="mb-2 px-1 text-xs text-muted-foreground">Arraste pelo ícone ou use o menu contextual.</Dialog.Description>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={({ active, over }) => {
            if (!over || active.id === over.id) return;
            move(Number(active.id), Number(over.id));
          }}>
            <SortableContext items={blocks.map((block) => String(block.index))} strategy={verticalListSortingStrategy}>
              <div className="space-y-1">
                {blocks.map((block) => (
                  <SortableBlock key={block.index} block={block} count={blocks.length} move={move} focus={focus} />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
