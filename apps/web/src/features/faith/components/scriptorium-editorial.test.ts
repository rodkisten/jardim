import { describe, expect, it } from "vitest";
import { editorialBlocks, displayReference } from "./scriptorium-editorial";

describe("editorial layout", () => {
  it("keeps exact raw offsets through paragraphs, rules and notes", () => {
    const source =
      "  Introduction.\n\n   The works of Cyril\n   are read today.\n\n___________\n\n[59] Hist. i. 37.\n";
    const blocks = editorialBlocks(source);
    expect(blocks.map((b) => source.slice(b.start, b.end)).join("")).toBe(
      source,
    );
    expect(blocks.map((b) => b.kind)).toEqual([
      "heading",
      "paragraph",
      "rule",
      "note",
    ]);
    expect(
      blocks.every((b, i) => i === 0 || blocks[i - 1]?.end === b.start),
    ).toBe(true);
  });
  it("preserves UTF-16 offsets and empty sources", () => {
    const source = "À fé 🕊️\n\n[1] Nota";
    expect(
      editorialBlocks(source)
        .map((b) => source.slice(b.start, b.end))
        .join(""),
    ).toBe(source);
    expect(editorialBlocks("")).toEqual([]);
  });
  it("localizes display references without mutating stored identifiers", () => {
    expect(displayReference("Front matter · 2")).toBe("Preliminares · 2");
    expect(displayReference("CAPÍTULO · Lecture I.")).toBe("Lecture I.");
  });
});
