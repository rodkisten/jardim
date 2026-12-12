import { ArrowDown, ArrowUp, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { reorderCollection } from "./collection-reorder";
import { useGardenInline } from "./inline-editing";

export function GardenCollectionControls<T>({
  path,
  items,
  index,
  min = 0,
}: {
  path: string;
  items: T[];
  index: number;
  min?: number;
}) {
  const editor = useGardenInline();
  if (!editor) return null;
  const move = (offset: number) => {
    const next = reorderCollection(items, index, index + offset);
    if (next) editor.update(path, next);
  };
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label="Opções do item"
          className="inline-flex size-8 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted"
        >
          <MoreHorizontal size={16} />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          collisionPadding={12}
          className="z-[120] min-w-40 max-w-[calc(100vw-24px)] rounded-xl border border-border bg-card p-1 font-sans text-sm text-foreground shadow-xl"
        >
          <DropdownMenu.Item
            disabled={index === 0}
            onSelect={() => move(-1)}
            className="flex items-center gap-2 rounded px-3 py-2 outline-none focus:bg-muted data-[disabled]:opacity-40"
          >
            <ArrowUp size={14} /> Mover para cima
          </DropdownMenu.Item>
          <DropdownMenu.Item
            disabled={index === items.length - 1}
            onSelect={() => move(1)}
            className="flex items-center gap-2 rounded px-3 py-2 outline-none focus:bg-muted data-[disabled]:opacity-40"
          >
            <ArrowDown size={14} /> Mover para baixo
          </DropdownMenu.Item>
          <DropdownMenu.Item
            disabled={items.length <= min}
            onSelect={() =>
              editor.update(
                path,
                items.filter((_, i) => i !== index),
              )
            }
            className="flex items-center gap-2 rounded px-3 py-2 text-destructive outline-none focus:bg-muted data-[disabled]:opacity-40"
          >
            <Trash2 size={14} /> Remover item
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

export function GardenCollectionAdd<T>({
  path,
  items,
  create,
  max = 100,
  label,
}: {
  path: string;
  items: T[];
  create: () => T;
  max?: number;
  label: string;
}) {
  const editor = useGardenInline();
  if (!editor) return null;
  return (
    <button
      type="button"
      disabled={items.length >= max}
      onClick={() => editor.update(path, [...items, create()])}
      className="flex items-center gap-1 rounded px-2 py-1 text-xs text-muted-foreground hover:bg-muted disabled:opacity-30"
    >
      <Plus size={14} />
      {label}
    </button>
  );
}
