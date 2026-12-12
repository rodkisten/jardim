import "fake-indexeddb/auto";
import { test, expect } from "vitest";
import { ComposerDB, loadComposer } from "../apps/web/src/utils/composer-store";
import {
  exportDraft,
  importDraft,
  restoreDraft,
} from "../apps/web/src/utils/vault-draft";
test("draft backup roundtrip and non-destructive restore", async () => {
  const db = new ComposerDB("draft-vault-" + crypto.randomUUID());
  try {
    const snapshot = {
      id: "current" as const,
      draft: { title: "Hoje", body: "Texto", tags: "vida", document: null },
      attachments: [
        {
          id: crypto.randomUUID(),
          name: "a.png",
          lastModified: 1,
          blob: new Blob(["image"], { type: "image/png" }),
        },
      ],
    };
    const file = await exportDraft(snapshot, "test-only-long-password");
    const preview = await importDraft(file, "test-only-long-password");
    expect(await preview.attachments[0].blob.text()).toBe("image");
    await restoreDraft(preview, db);
    expect((await loadComposer(db)).draft.body).toBe("Texto");
    await expect(restoreDraft(preview, db)).rejects.toThrow();
    await expect(importDraft(file, "wrong-password-long")).rejects.toThrow();
  } finally {
    await db.delete();
  }
});
