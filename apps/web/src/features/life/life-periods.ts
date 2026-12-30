import type { LifeEntry } from "./store";
import { memoryYear } from "./life-timeline";

export type PeriodGranularity = "decade" | "year" | "month";
export type PeriodFilter = { decade: string; year: string; month: string };
export const allPeriods: PeriodFilter = { decade: "all", year: "all", month: "all" };

export function entryPeriod(entry: LifeEntry) {
  const year = memoryYear(entry);
  const month = year && entry.temporal.value.length >= 7 ? entry.temporal.value.slice(5, 7) : "";
  return { year, month, decade: year ? String(Math.floor(Number(year) / 10) * 10) : "" };
}

export function matchesPeriod(entry: LifeEntry, filter: PeriodFilter) {
  const period = entryPeriod(entry);
  return (filter.decade === "all" || period.decade === filter.decade) &&
    (filter.year === "all" || period.year === filter.year) &&
    (filter.month === "all" || period.month === filter.month);
}

export function periodOptions(entries: LifeEntry[], filter: PeriodFilter) {
  const periods = entries.map(entryPeriod);
  const unique = (values: string[]) => [...new Set(values.filter(Boolean))].sort().reverse();
  return {
    decades: unique(periods.map((period) => period.decade)),
    years: unique(periods.filter((period) => filter.decade === "all" || period.decade === filter.decade).map((period) => period.year)),
    months: unique(periods.filter((period) => (filter.decade === "all" || period.decade === filter.decade) &&
      (filter.year === "all" || period.year === filter.year)).map((period) => period.month)).reverse(),
  };
}
const monthNames = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" });
export function monthLabel(month: string) {
  return monthNames.format(new Date("2000-" + month + "-01T00:00:00Z"));
}

export function periodGroups(entries: LifeEntry[], granularity: PeriodGranularity) {
  const groups = new Map<string, { label: string; entries: LifeEntry[] }>();
  for (const entry of entries) {
    const { year, month, decade } = entryPeriod(entry);
    const key = !year ? "unknown" : granularity === "decade" ? decade :
      granularity === "month" ? year + "-" + (month || "unknown") : year;
    const label = !year ? "Sem data" : granularity === "decade" ? "Anos " + decade :
      granularity === "month" ? (month ? monthLabel(month) + " de " + year : year + " · mês desconhecido") : year;
    const group = groups.get(key) ?? { label, entries: [] };
    group.entries.push(entry);
    groups.set(key, group);
  }
  return [...groups.values()];
}
