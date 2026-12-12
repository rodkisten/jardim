import { describe, expect, it } from "vitest";
import { draftMediaId } from "./composer-cloud-media";
describe("immutable draft media identity", () => {
  it("is stable across identical blobs", async () => {
    expect(await draftMediaId(new Blob(["hello"]))).toBe(
      await draftMediaId(new Blob(["hello"])),
    );
  });
  it("changes when content changes", async () => {
    expect(await draftMediaId(new Blob(["hello"]))).not.toBe(
      await draftMediaId(new Blob(["world"])),
    );
  });
  it("uses UUID version 8 and RFC variant", async () => {
    expect(await draftMediaId(new Blob(["hello"]))).toMatch(
      /^[a-f0-9]{8}-[a-f0-9]{4}-8[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/,
    );
  });
});
