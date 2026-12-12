import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "../../components/ui/button";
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
    <div className="flex items-center justify-end gap-1">
      <Button
        variant="ghost"
        size="icon"
        type="button"
        aria-label="Mover para cima"
        disabled={index === 0}
        onClick={() => move(-1)}
        className="size-8 motion-safe:transition-colors"
      >
        <ArrowUp size={14} />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        type="button"
        aria-label="Mover para baixo"
        disabled={index === items.length - 1}
        onClick={() => move(1)}
        className="size-8 motion-safe:transition-colors"
      >
        <ArrowDown size={14} />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        type="button"
        aria-label="Remover item"
        disabled={items.length <= min}
        onClick={() =>
          editor.update(
            path,
            items.filter((_, i) => i !== index),
          )
        }
        className="size-8 motion-safe:transition-colors"
      >
        <Trash2 size={14} />
      </Button>
    </div>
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
