import { arrayMove } from '@dnd-kit/sortable';

/** Reorder without mutating the persisted collection. */
export function reorderCollection<T>(items: T[], from: number, to: number): T[] | null {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0 || from >= items.length || to >= items.length || from === to) return null;
  return arrayMove(items, from, to);
}
