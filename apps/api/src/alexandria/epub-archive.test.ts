import { describe, expect, it } from "vitest";
import { createEpubArchive } from "./epub-archive";

function entry(
  path: string,
  value: string,
  size = new TextEncoder().encode(value).length,
) {
  return {
    path,
    size,
    async open() {
      return new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode(value));
          controller.close();
        },
      });
    },
  };
}

describe("EPUB archive limits", () => {
  it("reads UTF-8 entries", async () => {
    const archive = createEpubArchive([entry("OPS/a.xhtml", "oração")]);
    expect(await archive.readText("OPS/a.xhtml")).toBe("oração");
  });
  it("decodes UTF-16 BOM across stream chunks", async () => {
    for (const bytes of [
      [255, 254, 65, 0],
      [254, 255, 0, 65],
    ]) {
      const archive = createEpubArchive([
        {
          path: "a",
          size: bytes.length,
          async open() {
            return new ReadableStream<Uint8Array>({
              start(controller) {
                for (const byte of bytes)
                  controller.enqueue(Uint8Array.of(byte));
                controller.close();
              },
            });
          },
        },
      ]);
      expect(await archive.readText("a")).toBe("A");
    }
  });
  it("rejects duplicate and traversal entries", () => {
    expect(() => createEpubArchive([entry("../a", "")])).toThrow();
    expect(() => createEpubArchive([entry("a", ""), entry("a", "")])).toThrow();
  });
  it("rejects oversized declared and actual data", async () => {
    expect(() =>
      createEpubArchive([entry("a", "", 9 * 1024 * 1024)]),
    ).toThrow();
    await expect(
      createEpubArchive([entry("a", "overflow", 1)]).readText("a"),
    ).rejects.toThrow();
  });
});
