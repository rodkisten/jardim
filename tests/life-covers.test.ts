import { describe, expect, it } from "vitest";
import { chapterCoverEntries, coverCandidateLimit } from "../apps/web/src/features/life/life-covers";
import type { LifeEntry } from "../apps/web/src/features/life/store";

function memory(id: string, createdAt: number, contextIds: string[]): LifeEntry {
  return {
    id, createdAt, updatedAt: createdAt, contextIds, kind: "seed",
    original: "Exemplo sintético", title: "", narrative: "",
    temporal: { precision: "unknown", value: "", end: "", approximate: false },
  };
}

describe("LIFE local cover candidates", () => {
  it("uses only explicit links and orders by creation with stable ties", () => {
    const entries = [
      memory("b", 2, ["chapter", "chapter"]),
      memory("a", 2, ["chapter"]),
      memory("other", 99, ["other"]),
      memory("unlinked", 100, []),
      memory("old", 1, ["chapter"]),
    ];
    expect(chapterCoverEntries(entries).get("chapter")).toEqual(["a", "b", "old"]);
    expect(chapterCoverEntries(entries).get("other")).toEqual(["other"]);
    expect(entries[0]?.id).toBe("b");
  });
  it("bounds each context independently", () => {
    const entries = Array.from({ length: 20 }, (_, i) => memory(String(i), i, ["chapter"]));
    expect(chapterCoverEntries(entries).get("chapter")).toEqual(
      Array.from({ length: coverCandidateLimit }, (_, i) => String(19 - i)),
    );
  });
});
