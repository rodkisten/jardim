import "fake-indexeddb/auto";
import { test, expect } from "vitest";
import { GardenDB } from "../packages/local-db/src/index";
import {
  exportMedia,
  importMedia,
  restoreMedia,
} from "../apps/web/src/utils/vault-media";
test("encrypted backup preserves original image bytes", async () => {
  const source = new GardenDB("vault-source-" + crypto.randomUUID()),
    target = new GardenDB("vault-target-" + crypto.randomUUID());
  try {
    await source.plant({ title: "Foto", body: "Hoje", tags: [] }, [
      {
        name: "small.webp",
        blob: new Blob(["small"], { type: "image/webp" }),
        original: new Blob(["original"], { type: "image/png" }),
        originalName: "photo.png",
      },
    ]);
    const file = await exportMedia(source, "test-only-long-password");
    const preview = await importMedia(file, "test-only-long-password");
    expect(await preview.attachments[0].original?.text()).toBe("original");
    await restoreMedia(target, preview);
    const row = (await target.attachments.toArray())[0];
    expect(row.originalName).toBe("photo.png");
    expect(await row.original?.text()).toBe("original");
  } finally {
    await source.delete();
    await target.delete();
  }
});
