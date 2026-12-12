import "fake-indexeddb/auto";
import { expect, test } from "vitest";
import {
  ComposerDB,
  saveComposer,
  loadComposer,
  clearComposer,
  appendAttachments,
} from "../apps/web/src/utils/composer-store";
import {
  hasUpdateBlockers,
  setUpdateBlocker,
} from "../apps/web/src/utils/update-guard";
test("composer persists text and attachment bytes across database reopen", async () => {
  const name = "composer-test-" + crypto.randomUUID(),
    db = new ComposerDB(name);
  const blob = new Blob(["photo"], { type: "image/png" });
  await saveComposer(
    {
      id: "current",
      draft: { title: "Hoje", body: "Memória", tags: "fé", document: null },
      attachments: [{ blob, name: "photo.png", lastModified: 1 }],
    },
    db,
  );
  db.close();
  const reopened = new ComposerDB(name);
  const saved = await loadComposer(reopened);
  expect(saved.draft.body).toBe("Memória");
  expect(saved.attachments[0]?.blob.size).toBe(5);
  const metadata = await reopened.drafts.get("current");
  expect(metadata?.attachments).toBeUndefined();
  expect(await reopened.attachments.count()).toBe(1);
  await clearComposer(reopened);
  expect(await reopened.drafts.count()).toBe(0);
  await reopened.delete();
});
test("cleared drafts cannot be resurrected by stale tabs", async () => {
  const db = new ComposerDB("composer-generation-" + crypto.randomUUID());
  try {
    const empty = await loadComposer(db);
    const snapshot = {
      ...empty,
      draft: { title: "Test", body: "Draft", tags: "", document: null },
    };
    const revision = await saveComposer(snapshot, db);
    await expect(clearComposer(db, undefined)).rejects.toThrow();
    await clearComposer(db, revision);
    await expect(saveComposer(snapshot, db)).rejects.toThrow();
    const fresh = await loadComposer(db);
    expect(fresh.revision).toBeTruthy();
    expect(fresh.draft.body).toBe("");
    await expect(
      saveComposer({ ...fresh, draft: snapshot.draft }, db),
    ).resolves.toBeTruthy();
  } finally {
    await db.delete();
  }
});
test("attachments reject unsupported media and duplicate selections", () => {
  const file = new File(["a"], "a.png", { type: "image/png", lastModified: 1 });
  expect(appendAttachments([], [file, file], ["image/png"])).toHaveLength(1);
  expect(() => appendAttachments([], [file], ["audio/mpeg"])).toThrow();
});
test("updates remain blocked until persistence completes", () => {
  setUpdateBlocker("draft", true);
  setUpdateBlocker("submit", true);
  setUpdateBlocker("draft", false);
  expect(hasUpdateBlockers()).toBe(true);
  setUpdateBlocker("submit", false);
  expect(hasUpdateBlockers()).toBe(false);
});
