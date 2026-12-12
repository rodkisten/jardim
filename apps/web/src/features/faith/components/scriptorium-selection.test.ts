import { describe, expect, it } from "vitest";
import { selectionAnchor, sourceOffsets } from "./scriptorium-selection";
import { editorialBlocks } from "./scriptorium-editorial";
describe("annotation selection", () => {
  it("anchors Unicode quotations without rewriting source text", () => {
    expect(sourceOffsets("Fé 😀\n\nGraça", "Fé 😀\n\n", "Graça")).toEqual({
      start: 7,
      end: 12,
    });
    expect(sourceOffsets("Fé\n\nGraça", "Fé ", "Graça")).toBeNull();
    expect(sourceOffsets("Fé\n\nGraça", "Fé", "\n\n")).toBeNull();
  });
  it("keeps the toolbar inside the visible phone viewport", () => {
    const viewport = { left: 0, top: 0, width: 390, height: 700 };
    expect(
      selectionAnchor(
        { left: 10, right: 80, top: 180, bottom: 230 },
        viewport,
        320,
      ),
    ).toEqual({ left: 8, top: 242 });
    expect(
      selectionAnchor(
        { left: 300, right: 390, top: 620, bottom: 685 },
        viewport,
        320,
      ),
    ).toEqual({ left: 62, top: 556 });
  });
  it("recognizes long Portuguese chapter headings without altering offsets", () => {
    const body =
      "Capítulo 7 — " +
      "Uma explicação extensa ".repeat(12) +
      "\n\nO texto começa aqui.";
    const blocks = editorialBlocks(body);
    expect(blocks[0]?.kind).toBe("heading");
    expect(
      blocks.map((block) => body.slice(block.start, block.end)).join(""),
    ).toBe(body);
  });
});
