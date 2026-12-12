import { describe, expect, it } from "vitest";
import { decodePreviewImage } from "./preview-image";
describe("decodePreviewImage", () => {
  it("decodes supported image bytes", async () => {
    const blob = decodePreviewImage("data:image/jpeg;base64,AQID");
    expect(blob?.type).toBe("image/jpeg");
    expect(Array.from(new Uint8Array(await blob!.arrayBuffer()))).toEqual([
      1, 2, 3,
    ]);
  });
  it("rejects unsupported or malformed data", () => {
    for (const value of [
      undefined,
      "data:text/html;base64,AQID",
      "data:image/png;base64,!",
      "data:image/png;base64,",
      "data:image/png;base64,A",
    ])
      expect(decodePreviewImage(value)).toBeUndefined();
  });
  it("rejects oversized images", () => {
    expect(
      decodePreviewImage("data:image/png;base64," + "A".repeat(1400000)),
    ).toBeUndefined();
  });
});
