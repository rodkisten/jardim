import { describe, expect, it } from "vitest";
import { contextCounts, contextMemories } from "../apps/web/src/features/life/life-context-view";
import type { LifeContext } from "../apps/web/src/features/life/context-domain";
import type { LifeEntry } from "../apps/web/src/features/life/store";

const temporal = { precision: "unknown", value: "", end: "", approximate: false } as const;
const person: LifeContext = { id: "person", name: "Pessoa sintética", kind: "person", temporal };
const relationship: LifeContext = { id: "relationship", name: "Vínculo sintético", kind: "relationship", personId: person.id, temporal };
const chapter: LifeContext = { id: "chapter", name: "Capítulo sintético", kind: "chapter", temporal };
const contexts = [person, relationship, chapter];
function memory(id: string, contextIds: string[]): LifeEntry {
  return { id, contextIds, kind: "event", original: "Exemplo sintético", title: "", narrative: "", temporal, createdAt: 0, updatedAt: 0 };
}
const entries = [
  memory("direct", [person.id]),
  memory("relationship-only", [relationship.id]),
  memory("both", [person.id, relationship.id]),
  memory("chapter-only", [chapter.id]),
  memory("unlinked", []),
];

describe("LIFE context timelines", () => {
  it("includes explicit relationship links in a person's profile without duplicates", () => {
    expect(contextMemories(person, contexts, entries).map((entry) => entry.id))
      .toEqual(["direct", "relationship-only", "both"]);
    expect(contextCounts(contexts, entries).get(person.id)).toBe(3);
  });
  it("does not infer unrelated people or chapter memberships", () => {
    expect(contextMemories(chapter, contexts, entries).map((entry) => entry.id)).toEqual(["chapter-only"]);
    expect(contextMemories(relationship, contexts, entries).map((entry) => entry.id)).toEqual(["relationship-only", "both"]);
    expect(contextCounts(contexts, entries).get(relationship.id)).toBe(2);
  });
});
