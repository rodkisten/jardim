import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import type { ReactNode } from "react";
import { useGardenInline } from "./inline-editing";
import { collectionItemId, reorderCollection } from "./collection-reorder";

export function GardenSortableCollection<T>({
  items,
  path,
  children,
}: {
  items: T[];
  path: string;
  children: ReactNode;
}) {
  const editor = useGardenInline();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  if (!editor) return <>{children}</>;
  const ids = items.map(collectionItemId);
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      accessibility={{
        screenReaderInstructions: {
          draggable:
            "Pressione espaço para pegar o item, use as setas para mover e espaço para soltar. Escape cancela.",
        },
      }}
      onDragEnd={({ active, over }) => {
        if (!over) return;
        const from = ids.indexOf(String(active.id));
        const to = ids.indexOf(String(over.id));
        const next = reorderCollection(items, from, to);
        if (next) editor.update(path, next);
      }}
    >
      <SortableContext items={ids} strategy={rectSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  );
}

type SortableItemProps = {
  id: string;
  className?: string;
  children: ReactNode;
  as?: "div" | "li" | "tr";
  actions?: ReactNode;
};

export function GardenSortableItem(props: SortableItemProps) {
  const editor = useGardenInline();
  if (editor) return <EditableSortableItem {...props} />;
  const { as: Tag = "div", className, children } = props;
  return <Tag className={className}>{children}</Tag>;
}

function EditableSortableItem({
  id,
  className,
  children,
  as: Tag = "div",
  actions,
}: SortableItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });
  const handle = (
    <button
      ref={setActivatorNodeRef}
      type="button"
      {...attributes}
      {...listeners}
      aria-label="Arrastar para reordenar"
      className="inline-flex size-7 shrink-0 touch-none cursor-grab items-center justify-center rounded text-muted-foreground hover:bg-muted active:cursor-grabbing"
    >
      <GripVertical size={16} aria-hidden="true" />
    </button>
  );
  return (
    <Tag
      ref={setNodeRef}
      className={className}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.75 : undefined,
        position: "relative",
        zIndex: isDragging ? 1 : undefined,
      }}
    >
      {Tag === "tr" ? (
        <>
          {children}
          <td>
            <div className="flex items-center gap-1">
              {handle}
              {actions}
            </div>
          </td>
        </>
      ) : actions ? (
        <>
          <div className="flex min-w-0 items-center justify-end gap-1">
            {handle}
            {actions}
          </div>
          {children}
        </>
      ) : (
        <>
          {handle}
          {children}
        </>
      )}
    </Tag>
  );
}
