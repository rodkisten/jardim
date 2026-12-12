import { describe, expect, it } from "vitest";
import { parsePdfManifest } from "./pdf-manifest";

const sha = "a".repeat(64);
const manifest = {
  schemaVersion: 1,
  status: "requires-review",
  sourceSha256: sha,
  pageCount: 3,
  pages: [
    { page: 1, text: "Fé" },
    { page: 2, text: "" },
    { page: 3, text: "Razão" },
  ],
};

describe("Scriptorium PDF staging manifest", () => {
  it("preserves physical page identity", () => {
    const result = parsePdfManifest(manifest, sha);
    expect(result.emptyPages).toEqual([2]);
    expect(result.units.map((unit) => unit.sourcePage)).toEqual([1, 3]);
  });
  it("rejects mismatched source digests and reordered pages", () => {
    expect(() => parsePdfManifest(manifest, "b".repeat(64))).toThrow();
    expect(() =>
      parsePdfManifest(
        { ...manifest, pages: [...manifest.pages].reverse() },
        sha,
      ),
    ).toThrow();
  });
});
