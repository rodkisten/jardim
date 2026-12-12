import { describe, expect, it } from "vitest";
import { resolveEpubPath } from "./epub-path";

describe("EPUB archive references", () => {
  it("resolves relative chapters and encoded filenames", () => {
    expect(
      resolveEpubPath("OPS/book.opf", "text/Chapter%201.xhtml#intro"),
    ).toBe("OPS/text/Chapter 1.xhtml");
    expect(resolveEpubPath("OPS/package/book.opf", "../chapter.xhtml")).toBe(
      "OPS/chapter.xhtml",
    );
  });
  it("rejects archive escapes and external references", () => {
    for (const href of [
      "../../secret",
      "%2e%2e/%2e%2e/secret",
      "https://example.org/a",
      "/etc/passwd",
      "%2Fetc/passwd",
      "a%5Cb",
    ]) {
      expect(() => resolveEpubPath("OPS/book.opf", href)).toThrow();
    }
  });
});
