import { describe, expect, it } from "vitest";
import { parsePdfText } from "./pdf-text";

describe("PDF text normalization", () => {
  it("preserves physical page references including empty pages", () => {
    const result = parsePdfText("Fé\n\nRazão\f\fEsperança\f");
    expect(result.pageCount).toBe(3);
    expect(result.emptyPages).toEqual([2]);
    expect(result.units.map((unit) => unit.sourcePage)).toEqual([1, 1, 3]);
    expect(result.units.map((unit) => unit.ordinal)).toEqual([0, 1, 2]);
  });
  it("does not invent text for scanned documents", () => {
    expect(parsePdfText("\f\f").units).toEqual([]);
  });
});
