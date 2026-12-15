import "fake-indexeddb/auto";
import { expect, test } from "vitest";
import { GardenDB } from "../packages/local-db/src/index";
test("publication retries commit exactly one memory and delivery operation", async () => {
  const db = new GardenDB("publication-" + crypto.randomUUID());
  try {
    const input = { title: "Hoje", body: "Memória", tags: [] };
    const key = crypto.randomUUID();
    const [a, b] = await Promise.all([
      db.plant(input, [], key),
      db.plant(input, [], key),
    ]);
    expect(a.id).toBe(b.id);
    expect(await db.memories.count()).toBe(1);
    expect(await db.outbox.count()).toBe(1);
    expect((await db.plant(input, [], key)).id).toBe(a.id);
  } finally {
    await db.delete();
  }
});

import {
  ComposerDB,
  ComposerConflictError,
  loadComposer,
  saveComposer,
  clearComposer,
} from "../apps/web/src/utils/composer-store";

test("publication cleanup cannot erase a newer persisted draft", async () => {
  const composer = new ComposerDB("publication-draft-" + crypto.randomUUID());
  const garden = new GardenDB("publication-memory-" + crypto.randomUUID());
  try {
    const initial = await loadComposer(composer);
    const revision = await saveComposer(
      {
        ...initial,
        draft: { ...initial.draft, body: "Original" },
      },
      composer,
    );
    const published = await loadComposer(composer);
    await garden.plant(
      { title: "Hoje", body: "Original", tags: [] },
      [],
      revision,
    );
    const next = await saveComposer(
      {
        ...published,
        draft: { ...published.draft, body: "New edit" },
      },
      composer,
    );
    await expect(clearComposer(composer, revision)).rejects.toBeInstanceOf(
      ComposerConflictError,
    );
    expect((await loadComposer(composer)).revision).toBe(next);
    expect((await loadComposer(composer)).draft.body).toBe("New edit");
    expect(await garden.memories.count()).toBe(1);
  } finally {
    await composer.delete();
    await garden.delete();
  }
});

test("durable draft attachment survives an expired original handle", async () => {
  const composer = new ComposerDB("expired-draft-" + crypto.randomUUID());
  const garden = new GardenDB("expired-memory-" + crypto.randomUUID());
  try {
    const initial = await loadComposer(composer);
    const blob = new Blob(["image"], { type: "image/png" });
    const revision = await saveComposer({
      ...initial,
      attachments: [{ blob, name: "photo.png", lastModified: 0, id: crypto.randomUUID() }],
    }, composer);
    blob.arrayBuffer = async () => { throw new DOMException("File unavailable", "NotFoundError"); };
    const input = { title: "Hoje", body: "Memória", tags: [] };
    await expect(garden.plant(input, [{ blob, name: "photo.png" }], revision)).rejects.toThrow();
    const persisted = await loadComposer(composer);
    expect(persisted.revision).toBe(revision);
    await garden.plant(input, persisted.attachments, revision);
    expect(await garden.memories.count()).toBe(1);
    expect(await garden.outbox.count()).toBe(1);
    expect(await garden.attachments.count()).toBe(1);
  } finally {
    await composer.delete();
    await garden.delete();
  }
});
