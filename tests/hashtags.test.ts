import { describe, expect, it } from "vitest";
import {
  hashtagParts,
  memoryHashtags,
  normalizeTag,
  matchesHashtag,
  buildHashtagIndex,
} from "../apps/web/src/utils/hashtags";
import {
  hashtagCandidates,
  suggestHashtags,
  inlineHashtagAtCursor,
} from "../apps/web/src/utils/hashtag-suggestions";
describe("Pétalas hashtags", () => {
  it("normalizes Unicode and case", () => {
    expect(normalizeTag("#REFLEXÃO")).toBe("reflexão");
    expect(normalizeTag("reflexa\u0303o")).toBe("reflexão");
  });
  it("ignores URL fragments and deduplicates tags", () => {
    const memory = {
      title: "#Vida",
      body: "#vida #reflexão https://example.com/#ignored",
      tags: ["VIDA"],
    };
    expect(memoryHashtags(memory)).toEqual(["vida", "reflexão"]);
    expect(matchesHashtag(memory, "vid")).toBe(false);
    expect(
      hashtagParts("https://example.com/#ignored").some((part) => part.tag),
    ).toBe(false);
  });
  it("ranks live suggestions by prefix and frequency while preserving exclusions", () => {
    const memories = [
      {
        id: "1",
        title: "#Reflexão",
        body: "#vida",
        tags: ["vida"],
        createdAt: "2026-12-01T10:00:00Z",
      },
      {
        id: "2",
        title: "Dia",
        body: "#reflexão #recomeço",
        tags: [],
        createdAt: "2026-12-02T10:00:00Z",
      },
      {
        id: "3",
        title: "Dia",
        body: "#vida",
        tags: [],
        createdAt: "2026-11-30T10:00:00Z",
      },
    ] as Parameters<typeof buildHashtagIndex>[0];
    const candidates = hashtagCandidates(buildHashtagIndex(memories));
    expect(
      suggestHashtags(candidates, "#re").map((item) => [item.tag, item.count]),
    ).toEqual([
      ["reflexão", 2],
      ["recomeço", 1],
    ]);
    expect(
      suggestHashtags(candidates, "", ["VIDA"]).every(
        (item) => item.tag !== "vida",
      ),
    ).toBe(true);
    expect(suggestHashtags(candidates, "re?")).toEqual([]);
  });
  it("detects inline hashtags but not links or mid-word fragments", () => {
    expect(inlineHashtagAtCursor("A minha #ref")).toEqual({
      query: "ref",
      length: 4,
    });
    expect(inlineHashtagAtCursor("https://example.com/#ref")).toBeNull();
    expect(inlineHashtagAtCursor("texto#ref")).toBeNull();
    expect(inlineHashtagAtCursor("A minha #ref depois")).toBeNull();
    expect(inlineHashtagAtCursor("A minha #")).toBeNull();
    expect(inlineHashtagAtCursor("(#memória")).toEqual({
      query: "memória",
      length: 8,
    });
  });
});
