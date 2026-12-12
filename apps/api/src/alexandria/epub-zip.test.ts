import { describe, expect, it } from "vitest";
import { openEpubZip } from "./epub-zip";

/** Minimal stored ZIP fixture with a central directory and local header. */
function fixture(path: string, body: string) {
  const name = new TextEncoder().encode(path);
  const data = new TextEncoder().encode(body);
  const central = 30 + name.length + data.length;
  const end = central + 46 + name.length;
  const bytes = new Uint8Array(end + 22);
  const view = new DataView(bytes.buffer);
  const u16 = (offset: number, value: number) =>
    view.setUint16(offset, value, true);
  const u32 = (offset: number, value: number) =>
    view.setUint32(offset, value, true);
  u32(0, 0x04034b50);
  u16(4, 20);
  u32(18, data.length);
  u32(22, data.length);
  u16(26, name.length);
  bytes.set(name, 30);
  bytes.set(data, 30 + name.length);
  u32(central, 0x02014b50);
  u16(central + 6, 20);
  u32(central + 20, data.length);
  u32(central + 24, data.length);
  u16(central + 28, name.length);
  bytes.set(name, central + 46);
  u32(end, 0x06054b50);
  u16(end + 8, 1);
  u16(end + 10, 1);
  u32(end + 12, end - central);
  u32(end + 16, central);
  return bytes;
}

describe("EPUB ZIP integration", () => {
  it("reads a stored XHTML chapter from a binary archive", async () => {
    const archive = openEpubZip(
      fixture("OPS/chapter.xhtml", "<p>Fé e razão</p>"),
    );
    expect(await archive.readText("OPS/chapter.xhtml")).toBe(
      "<p>Fé e razão</p>",
    );
  });
  it("rejects traversal in binary archive entries", () => {
    expect(() => openEpubZip(fixture("../chapter.xhtml", "text"))).toThrow();
  });
  it("rejects truncated archives", () => {
    expect(() =>
      openEpubZip(fixture("chapter.xhtml", "text").slice(0, -1)),
    ).toThrow();
  });
});
