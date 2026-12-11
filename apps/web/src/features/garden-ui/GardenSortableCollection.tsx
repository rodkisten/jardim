import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import type { ReactNode } from 'react';
import { useGardenInline } from './inline-editing';
import { reorderCollection } from './collection-reorder';

export function GardenSortableCollection<T extends { id: string }>({ items, path, children }: { items: T[]; path: string; children: ReactNode }) {
  const editor = useGardenInline();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  if (!editor) return <>{children}</>;
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={({ active, over }) => {
      if (!over) return;
      const next = reorderCollection(items, items.findIndex(item => item.id === active.id), items.findIndex(item => item.id === over.id));
      if (next) editor.update(path, next);
    }}>
      <SortableContext items={items.map(item => item.id)} strategy={rectSortingStrategy}>{children}</SortableContext>
    </DndContext>
  );
}

export function GardenSortableItem({ id, className, children, as: Tag = 'div' }: { id: string; className?: string; children: ReactNode; as?: 'div' | 'li' }) {
  const editor = useGardenInline();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id, disabled: !editor });
  return (
    <Tag ref={setNodeRef} className={className} style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.75 : undefined, position: 'relative', zIndex: isDragging ? 1 : undefined }}>
      {editor && <button ref={setActivatorNodeRef} type="button" {...attributes} {...listeners} aria-label="Arrastar para reordenar" className="touch-none cursor-grab rounded p-2 text-muted-foreground hover:bg-muted active:cursor-grabbing"><GripVertical size={16} /></button>}
      {children}
    </Tag>
  );
}
