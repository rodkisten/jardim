import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  ComposerConflictError,
  ComposerDB,
  saveComposer,
  loadComposer,
  clearComposer,
} from "../apps/web/src/utils/composer-store";

describe("Composer attachment storage", () => {
  it("keeps attachments separate from draft metadata and clears both stores", async () => {
    const db = new ComposerDB("composer-selective-" + crypto.randomUUID());
    try {
      const initial = await loadComposer(db);
      const attachment = {
        id: "photo",
        blob: new Blob(["photo"]),
        name: "photo.jpg",
        lastModified: 1,
      };
      const snapshot = { ...initial, attachments: [attachment] };
      const revision = await saveComposer(snapshot, db);
      const editedRevision = await saveComposer(
        { ...snapshot, revision, draft: { ...snapshot.draft, body: "Edited" } },
        db,
      );
      expect((await db.drafts.get("current"))?.attachments).toBeUndefined();
      expect(await db.attachments.count()).toBe(1);
      expect((await loadComposer(db)).draft.body).toBe("Edited");
      const emptyRevision = await saveComposer(
        { ...snapshot, revision: editedRevision, attachments: [] },
        db,
      );
      expect(await db.attachments.count()).toBe(0);
      await clearComposer(db, emptyRevision);
      expect(await db.drafts.count()).toBe(0);
    } finally {
      await db.delete();
    }
  });
  it("rejects stale writes and clears without changing the committed draft", async () => {
    const db = new ComposerDB("composer-conflict-" + crypto.randomUUID());
    try {
      const initial = await loadComposer(db);
      await saveComposer(initial, db);
      const first = await loadComposer(db);
      const second = await loadComposer(db);
      const revision = await saveComposer(
        { ...first, draft: { ...first.draft, body: "Current" } },
        db,
      );
      await expect(
        saveComposer(
          { ...second, draft: { ...second.draft, body: "Stale" } },
          db,
        ),
      ).rejects.toBeInstanceOf(ComposerConflictError);
      await expect(clearComposer(db, second.revision)).rejects.toBeInstanceOf(
        ComposerConflictError,
      );
      expect((await loadComposer(db)).draft.body).toBe("Current");
      expect((await loadComposer(db)).revision).toBe(revision);
      await clearComposer(db, revision);
      expect(await db.drafts.count()).toBe(0);
    } finally {
      await db.delete();
    }
  });
});
