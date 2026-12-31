import type { LifeEntry } from "./store";
import { entryPeriod } from "./life-periods";
import { overlaps } from "./life-intelligence";

export function localCalendarDate(now = new Date()) {
  return [
    String(now.getFullYear()).padStart(4, "0"),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}

export function retrospectiveYears(entries: LifeEntry[]) {
  return [...new Set(entries.map((entry) => entryPeriod(entry).year).filter(Boolean))]
    .sort().reverse();
}

export function retrospectivePeriod(entries: LifeEntry[], year: string, month: string) {
  return entries.filter((entry) => {
    const period = entryPeriod(entry);
    return period.year === year && (month === "all" || period.month === month);
  }).sort((a, b) =>
    b.temporal.value.localeCompare(a.temporal.value) ||
    b.createdAt - a.createdAt || a.id.localeCompare(b.id),
  );
}

export function anniversaryMemories(entries: LifeEntry[], today: string) {
  return entries.filter((entry) =>
    entry.temporal.precision === "day" && !entry.temporal.approximate &&
    entry.temporal.value.slice(0, 4) < today.slice(0, 4) &&
    entry.temporal.value.slice(5) === today.slice(5),
  ).sort((a, b) => b.temporal.value.localeCompare(a.temporal.value) || a.id.localeCompare(b.id));
}

export function memoryConnections(entry: LifeEntry, entries: LifeEntry[], validContextIds: ReadonlySet<string>) {
  const ids = new Set((entry.contextIds ?? []).filter((id) => validContextIds.has(id)));
  return entries.filter((item) => item.id !== entry.id).map((item) => ({
    entry: item,
    shared: new Set((item.contextIds ?? []).filter((id) => ids.has(id))).size,
    period: overlaps(entry.temporal, item.temporal),
  })).filter((item) => item.shared || item.period)
    .sort((a, b) =>
      Number(b.shared > 0 && b.period) - Number(a.shared > 0 && a.period) ||
      b.shared - a.shared || Number(b.period) - Number(a.period) ||
      b.entry.temporal.value.localeCompare(a.entry.temporal.value) ||
      b.entry.updatedAt - a.entry.updatedAt || a.entry.id.localeCompare(b.entry.id),
    );
}
