import { reorderCollection } from "./collection-reorder";

type ColumnAction =
  | { type: "add" }
  | { type: "remove"; index: number }
  | { type: "move"; from: number; to: number };

/** Apply header and cell edits together so column associations cannot drift. */
export function editTableColumns(
  columns: string[],
  rows: string[][],
  action: ColumnAction,
) {
  if (rows.some((row) => row.length !== columns.length)) return null;
  if (action.type === "add") {
    if (columns.length >= 12) return null;
    return {
      columns: [...columns, "Nova coluna"],
      rows: rows.map((row) => [...row, ""]),
    };
  }
  if (action.type === "move") {
    const next = reorderCollection(columns, action.from, action.to);
    if (!next) return null;
    return {
      columns: next,
      rows: rows.map((row) => reorderCollection(row, action.from, action.to)!),
    };
  }
  if (
    columns.length <= 1 ||
    !Number.isInteger(action.index) ||
    action.index < 0 ||
    action.index >= columns.length
  )
    return null;
  return {
    columns: columns.filter((_, i) => i !== action.index),
    rows: rows.map((row) => row.filter((_, i) => i !== action.index)),
  };
}
