export type NavigationMode = "diff" | "before" | "after";

export interface NavigationEntry {
  filename: string;
  mode: NavigationMode;
}

export interface NavigationHistory {
  entries: NavigationEntry[];
  cursor: number;
}

export const MAX_NAVIGATION_ENTRIES = 64;

export function createNavigationHistory(): NavigationHistory {
  return {
    entries: [],
    cursor: -1,
  };
}

export function visitNavigation(
  history: NavigationHistory,
  entry: NavigationEntry,
): NavigationHistory {
  const current = history.entries[history.cursor];

  if (current?.filename === entry.filename && current.mode === entry.mode) {
    return history;
  }

  const entries = [
    ...history.entries.slice(0, history.cursor + 1),
    entry,
  ].slice(-MAX_NAVIGATION_ENTRIES);

  return {
    entries,
    cursor: entries.length - 1,
  };
}

export function moveNavigation(
  history: NavigationHistory,
  cursor: number,
): NavigationHistory {
  if (
    !Number.isInteger(cursor) ||
    cursor < 0 ||
    cursor >= history.entries.length ||
    cursor === history.cursor
  ) {
    return history;
  }

  return {
    ...history,
    cursor,
  };
}
