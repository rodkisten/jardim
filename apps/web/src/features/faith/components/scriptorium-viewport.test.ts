import { describe, it, expect } from "vitest";
import { readingPercent, chapterLabel } from "./scriptorium-viewport";
import { collectFootnotes, resolveFootnote } from "./scriptorium-editorial";
describe("reader viewport", () => {
  it("uses the actual ordinal and intra-unit position", () => {
    expect(readingPercent(0, 0, 99)).toBe(0);
    expect(readingPercent(25, 0.5, 49)).toBe(51);
    expect(readingPercent(49, 1, 49)).toBe(100);
    expect(readingPercent(20, 1, 0)).toBe(100);
  });
  it("displays the chapter rather than the internal chunk", () => {
    expect(chapterLabel("CAPÍTULO · Lecture III.")).toBe("Catequese III.");
    expect(chapterLabel("Book I. · 12")).toBe("Livro I.");
    expect(chapterLabel("Front matter · 2")).toBe("Preliminares");
  });
  it("links notes with stable source references", () => {
    const notes = collectFootnotes([
      { ordinal: 5, body: "Text [7].\n\n[7] A note.\n\n[8] Another." },
    ]);
    expect(resolveFootnote(notes, "7", 4)?.text).toBe("A note.");
    expect(resolveFootnote(notes, "9", 4)).toBeUndefined();
  });
});
