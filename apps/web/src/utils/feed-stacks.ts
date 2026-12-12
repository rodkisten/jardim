export function feedStacks<T>(
  items: readonly T[],
  key: (item: T) => string | undefined,
  time: (item: T) => string,
): T[][] {
  const groups: T[][] = [];
  const latest = new Map<string, T[]>();
  for (const item of items) {
    const id = key(item);
    const group = id ? latest.get(id) : undefined;
    const gap = group
      ? Math.abs(
          Date.parse(time(item)) - Date.parse(time(group[group.length - 1]!)),
        )
      : Infinity;
    if (group && gap <= 30 * 60_000) {
      group.push(item);
    } else {
      const next = [item];
      groups.push(next);
      if (id) latest.set(id, next);
    }
  }
  return groups;
}
