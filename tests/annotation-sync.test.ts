import "fake-indexeddb/auto";
import { afterEach, expect, test, vi } from "vitest";
import { GardenDB, synchronizeAnnotations } from "@rodkisten/jardim-local-db";

const databases: GardenDB[] = [];
function database() {
  const db = new GardenDB(crypto.randomUUID());
  databases.push(db);
  return db;
}
const draft = {
  owner: "reader-a",
  edition: "edition-a",
  unit_id: 1,
  kind: "highlight" as const,
  color: "purple",
  note: null,
  start_offset: 0,
  end_offset: 5,
};
afterEach(async () => {
  await Promise.all(databases.splice(0).map((db) => db.delete()));
});
test("local creation persists delivery intent and isolates scopes", async () => {
  const db = database();
  const annotation = await db.createAnnotation(draft);
  expect(await db.listAnnotations(draft.owner, draft.edition)).toEqual([
    annotation,
  ]);
  expect(await db.listAnnotations("reader-b", draft.edition)).toEqual([]);
  expect(await db.listAnnotations(draft.owner, "edition-b")).toEqual([]);
  expect(await db.annotationOutbox.count()).toBe(1);
});
test("remote snapshot preserves pending creation and deletion", async () => {
  const db = database();
  const annotation = await db.createAnnotation(draft);
  await db.reconcileAnnotations(draft.owner, draft.edition, []);
  expect(await db.listAnnotations(draft.owner, draft.edition)).toEqual([
    annotation,
  ]);
  await db.deleteAnnotation(draft.owner, draft.edition, annotation.id);
  await db.reconcileAnnotations(draft.owner, draft.edition, [annotation]);
  expect(await db.listAnnotations(draft.owner, draft.edition)).toEqual([]);
  expect(await db.annotationOutbox.count()).toBe(2);
});
test("remote reconciliation cannot remove another scope", async () => {
  const db = database();
  const annotation = await db.createAnnotation(draft);
  await db.annotationOutbox.clear();
  await db.reconcileAnnotations("reader-b", draft.edition, []);
  expect(await db.listAnnotations(draft.owner, draft.edition)).toEqual([
    annotation,
  ]);
  await db.reconcileAnnotations(draft.owner, draft.edition, []);
  expect(await db.listAnnotations(draft.owner, draft.edition)).toEqual([]);
});

test("failed delivery retains operation and retries with stable identity", async () => {
  const db = database();
  const annotation = await db.createAnnotation(draft);
  vi.stubGlobal("navigator", {
    locks: {
      request: async (_name: string, run: () => Promise<unknown>) => run(),
    },
  });
  try {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(Response.json({ id: annotation.id }));
    await expect(
      synchronizeAnnotations(db, draft.owner, draft.edition, fetcher),
    ).rejects.toThrow("offline");
    expect(await db.annotationOutbox.count()).toBe(1);
    await synchronizeAnnotations(db, draft.owner, draft.edition, fetcher);
    expect(await db.annotationOutbox.count()).toBe(0);
    for (const [, init] of fetcher.mock.calls) {
      expect(JSON.parse(String(init?.body)).clientId).toBe(annotation.id);
      expect(new Headers(init?.headers).get("X-Annotation-Owner")).toBe(
        draft.owner,
      );
    }
  } finally {
    vi.unstubAllGlobals();
  }
});
test("rejected session and incorrect receipt preserve delivery intent", async () => {
  const db = database();
  await db.createAnnotation(draft);
  vi.stubGlobal("navigator", {
    locks: {
      request: async (_name: string, run: () => Promise<unknown>) => run(),
    },
  });
  try {
    for (const response of [
      new Response(null, { status: 403 }),
      Response.json({ id: "foreign" }),
    ]) {
      await expect(
        synchronizeAnnotations(
          db,
          draft.owner,
          draft.edition,
          async () => response,
        ),
      ).rejects.toThrow();
      expect(await db.annotationOutbox.count()).toBe(1);
    }
  } finally {
    vi.unstubAllGlobals();
  }
});

test("concurrent exchanges hold the lock through reconciliation", async () => {
  const db = database();
  let tail = Promise.resolve();
  vi.stubGlobal("navigator", {
    locks: {
      request: (_name: string, run: () => Promise<void>) => {
        const task = tail.then(run);
        tail = task.catch(() => {});
        return task;
      },
    },
  });
  try {
    const events: string[] = [];
    const fetcher = vi.fn<typeof fetch>();
    await Promise.all([
      synchronizeAnnotations(
        db,
        draft.owner,
        draft.edition,
        fetcher,
        async () => {
          events.push("first:start");
          await Promise.resolve();
          events.push("first:end");
        },
      ),
      synchronizeAnnotations(
        db,
        draft.owner,
        draft.edition,
        fetcher,
        async () => {
          events.push("second:start");
          events.push("second:end");
        },
      ),
    ]);
    expect(events).toEqual([
      "first:start",
      "first:end",
      "second:start",
      "second:end",
    ]);
  } finally {
    vi.unstubAllGlobals();
  }
});
test("clock rollback cannot send deletion before creation", async () => {
  const db = database();
  const annotation = await db.createAnnotation(draft);
  await db.deleteAnnotation(draft.owner, draft.edition, annotation.id);
  const operations = await db.annotationOutbox.toArray();
  await db.annotationOutbox.bulkPut(
    operations.map((op) => ({
      ...op,
      createdAt: op.kind === "create" ? 200 : 100,
    })),
  );
  vi.stubGlobal("navigator", {
    locks: {
      request: async (_name: string, run: () => Promise<unknown>) => run(),
    },
  });
  try {
    const methods: string[] = [];
    await synchronizeAnnotations(
      db,
      draft.owner,
      draft.edition,
      async (_url, init) => {
        methods.push(init?.method ?? "");
        return Response.json(
          init?.method === "POST" ? { id: annotation.id } : { ok: true },
        );
      },
    );
    expect(methods).toEqual(["POST", "DELETE"]);
    expect(await db.annotationOutbox.count()).toBe(0);
  } finally {
    vi.unstubAllGlobals();
  }
});

test("duplicate snapshot identities cannot modify the cache", async () => {
  const db = database();
  const annotation = await db.createAnnotation(draft);
  await db.annotationOutbox.clear();
  const duplicate = { ...annotation, color: "green" };
  await expect(
    db.reconcileAnnotations(draft.owner, draft.edition, [duplicate, duplicate]),
  ).rejects.toThrow("Duplicate");
  expect(await db.listAnnotations(draft.owner, draft.edition)).toEqual([
    annotation,
  ]);
});
test("capped snapshots cannot erase omitted annotations", async () => {
  const db = database();
  const annotation = await db.createAnnotation(draft);
  await db.annotationOutbox.clear();
  const remote = Array.from({ length: 500 }, () => ({
    ...annotation,
    id: crypto.randomUUID(),
  }));
  await db.reconcileAnnotations(draft.owner, draft.edition, remote);
  expect(await db.listAnnotations(draft.owner, draft.edition)).toHaveLength(
    501,
  );
});

test("cross-unit annotation batch rolls back cache and outbox together", async () => {
  const db = database();
  await expect(
    db.transaction("rw", db.annotationCache, db.annotationOutbox, async () => {
      await db.createAnnotation(draft);
      await db.createAnnotation({ ...draft, unit_id: 2 });
      throw Error("rollback");
    }),
  ).rejects.toThrow("rollback");
  expect(await db.listAnnotations(draft.owner, draft.edition)).toEqual([]);
  expect(await db.annotationOutbox.count()).toBe(0);
  await db.transaction(
    "rw",
    db.annotationCache,
    db.annotationOutbox,
    async () => {
      await db.createAnnotation(draft);
      await db.createAnnotation({ ...draft, unit_id: 2 });
    },
  );
  expect(await db.listAnnotations(draft.owner, draft.edition)).toHaveLength(2);
  expect(await db.annotationOutbox.count()).toBe(2);
});
