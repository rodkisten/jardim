import { arrayMove } from "@dnd-kit/sortable";

/** Reorder without mutating the persisted collection. */
export function reorderCollection<T>(
  items: T[],
  from: number,
  to: number,
): T[] | null {
  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from < 0 ||
    to < 0 ||
    from >= items.length ||
    to >= items.length ||
    from === to
  )
    return null;
  return arrayMove(items, from, to);
}

/** Legacy collections without IDs use positional keys only during editing; never persist them. */
export function collectionItemId(item: unknown, index: number): string {
  if (
    item &&
    typeof item === "object" &&
    "id" in item &&
    typeof item.id === "string"
  ) {
    return item.id;
  }
  return `position:${index}`;
}
