import type { LifeEntry } from "./store";
import type { LifeContext } from "./context-domain";
import type { LifeTemporal } from "./temporal";
import { contextMembers } from "./life-context-view";

const month = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" });
const day = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function formatPart(value: string) {
  if (value.length === 4) return value;
  const date = new Date(value.length === 7 ? value + "-01T00:00:00Z" : value + "T00:00:00Z");
  if (!Number.isFinite(date.getTime())) return value;
  if (value.length === 7) return month.format(date) + " de " + value.slice(0, 4);
  return day.format(date);
}

export function memoryDate(date: LifeTemporal) {
  if (date.precision === "unknown") return "Data ainda desconhecida";
  const label = date.precision === "range"
    ? formatPart(date.value) + " – " + formatPart(date.end)
    : formatPart(date.value);
  return date.approximate ? "Por volta de " + label : label;
}

export function memoryYear(entry: LifeEntry) {
  return entry.temporal.precision === "unknown" ? "" : entry.temporal.value.slice(0, 4);
}

export function foldMemoryText(value: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR");
}

export function filterMemories(entries: LifeEntry[], contexts: LifeContext[], query: string, year: string, contextId: string, inbox: boolean) {
  const names = new Map(contexts.map((item) => [item.id, item.name]));
  const selectedContext = contexts.find((item) => item.id === contextId);
  const linked = selectedContext ? contextMembers(selectedContext, contexts) : new Set([contextId]);
  const terms = foldMemoryText(query.trim()).split(/\s+/).filter(Boolean);
  return entries.filter((entry) => {
    if (year !== "all" && memoryYear(entry) !== year) return false;
    if (contextId && !(entry.contextIds ?? []).some((id) => linked.has(id))) return false;
    if (!terms.length) return true;
    const content = foldMemoryText([
      entry.title, entry.original, entry.narrative, entry.temporal.value, entry.temporal.end, memoryDate(entry.temporal),
      ...(entry.contextIds ?? []).map((id) => names.get(id) ?? ""),
    ].join(" "));
    return terms.every((term) => content.includes(term));
  }).sort((a, b) => inbox
    ? b.createdAt - a.createdAt || a.id.localeCompare(b.id)
    : memoryYear(b).localeCompare(memoryYear(a)) ||
      b.temporal.value.localeCompare(a.temporal.value) ||
      b.createdAt - a.createdAt || a.id.localeCompare(b.id));
}

export function groupMemories(entries: LifeEntry[], inbox: boolean) {
  const groups = new Map<string, LifeEntry[]>();
  for (const entry of entries) {
    const key = inbox ? "Por organizar" : memoryYear(entry) || "Sem data";
    const group = groups.get(key) ?? [];
    group.push(entry);
    groups.set(key, group);
  }
  return [...groups.entries()];
}

export function memoryTitle(entry: LifeEntry) {
  return entry.title || entry.original;
}
