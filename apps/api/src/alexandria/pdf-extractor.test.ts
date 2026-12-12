import { describe, expect, it, vi } from "vitest";
import { extractPdf } from "./pdf-extractor";

describe("PDF extraction boundary", () => {
  const pdf = new TextEncoder().encode("%PDF-1.7");
  it("rejects invalid input before calling the extractor", async () => {
    const extractor = vi.fn(async () => "text");
    await expect(extractPdf(new Uint8Array(10), extractor)).rejects.toThrow();
    expect(extractor).not.toHaveBeenCalled();
  });
  it("preserves page references from the trusted extractor", async () => {
    const result = await extractPdf(pdf, async () => "Fé\fRazão\f");
    expect(result.units.map((unit) => unit.sourcePage)).toEqual([1, 2]);
  });
  it("requires OCR when extraction returns no text", async () => {
    await expect(extractPdf(pdf, async () => "\f")).rejects.toThrow(
      "OCR required",
    );
  });
});
