import type { LifeContext } from "./context-domain";
import type { LifeEntry } from "./store";

export function contextMembers(context: LifeContext, contexts: LifeContext[]) {
  const ids = new Set([context.id]);
  if (context.kind === "person") {
    for (const item of contexts) {
      if (item.kind === "relationship" && item.personId === context.id)
        ids.add(item.id);
    }
  }
  return ids;
}

export function contextMemories(
  context: LifeContext,
  contexts: LifeContext[],
  entries: LifeEntry[],
) {
  const ids = contextMembers(context, contexts);
  return entries.filter((entry) =>
    entry.contextIds?.some((id) => ids.has(id)),
  );
}

export function contextCounts(contexts: LifeContext[], entries: LifeEntry[]) {
  const parents = new Map(
    contexts.flatMap((item) =>
      item.kind === "relationship" ? [[item.id, item.personId] as const] : [],
    ),
  );
  const counts = new Map<string, number>();
  for (const entry of entries) {
    const ids = new Set(entry.contextIds ?? []);
    for (const id of entry.contextIds ?? []) {
      const person = parents.get(id);
      if (person) ids.add(person);
    }
    for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}
