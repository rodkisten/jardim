import 'fake-indexeddb/auto';
import { afterEach, expect, test, vi } from 'vitest';
import { GardenDB, synchronizeAnnotations } from '@rodkisten/jardim-local-db';

const databases: GardenDB[] = [];
function database() {
  const db = new GardenDB(crypto.randomUUID());
  databases.push(db);
  return db;
}
const draft = {
  owner: 'reader-a', edition: 'edition-a', unit_id: 1,
  kind: 'highlight' as const, color: 'purple', note: null,
  start_offset: 0, end_offset: 5,
};
afterEach(async () => {
  await Promise.all(databases.splice(0).map(db => db.delete()));
});
test('local creation persists delivery intent and isolates scopes', async () => {
  const db = database();
  const annotation = await db.createAnnotation(draft);
  expect(await db.listAnnotations(draft.owner, draft.edition)).toEqual([annotation]);
  expect(await db.listAnnotations('reader-b', draft.edition)).toEqual([]);
  expect(await db.listAnnotations(draft.owner, 'edition-b')).toEqual([]);
  expect(await db.annotationOutbox.count()).toBe(1);
});
test('remote snapshot preserves pending creation and deletion', async () => {
  const db = database();
  const annotation = await db.createAnnotation(draft);
  await db.reconcileAnnotations(draft.owner, draft.edition, []);
  expect(await db.listAnnotations(draft.owner, draft.edition)).toEqual([annotation]);
  await db.deleteAnnotation(draft.owner, draft.edition, annotation.id);
  await db.reconcileAnnotations(draft.owner, draft.edition, [annotation]);
  expect(await db.listAnnotations(draft.owner, draft.edition)).toEqual([]);
  expect(await db.annotationOutbox.count()).toBe(2);
});
test('remote reconciliation cannot remove another scope', async () => {
  const db = database();
  const annotation = await db.createAnnotation(draft);
  await db.annotationOutbox.clear();
  await db.reconcileAnnotations('reader-b', draft.edition, []);
  expect(await db.listAnnotations(draft.owner, draft.edition)).toEqual([annotation]);
  await db.reconcileAnnotations(draft.owner, draft.edition, []);
  expect(await db.listAnnotations(draft.owner, draft.edition)).toEqual([]);
});

test('failed delivery retains operation and retries with stable identity', async () => {
  const db = database();
  const annotation = await db.createAnnotation(draft);
  vi.stubGlobal('navigator', { locks: { request: async (_name: string, run: () => Promise<unknown>) => run() } });
  try {
    const fetcher = vi.fn<typeof fetch>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(Response.json({ id: annotation.id }));
    await expect(synchronizeAnnotations(db, draft.owner, draft.edition, fetcher)).rejects.toThrow('offline');
    expect(await db.annotationOutbox.count()).toBe(1);
    await synchronizeAnnotations(db, draft.owner, draft.edition, fetcher);
    expect(await db.annotationOutbox.count()).toBe(0);
    for (const [, init] of fetcher.mock.calls) {
      expect(JSON.parse(String(init?.body)).clientId).toBe(annotation.id);
      expect(new Headers(init?.headers).get('X-Annotation-Owner')).toBe(draft.owner);
    }
  } finally {
    vi.unstubAllGlobals();
  }
});
test('rejected session and incorrect receipt preserve delivery intent', async () => {
  const db = database();
  await db.createAnnotation(draft);
  vi.stubGlobal('navigator', { locks: { request: async (_name: string, run: () => Promise<unknown>) => run() } });
  try {
    for (const response of [new Response(null, { status: 403 }), Response.json({ id: 'foreign' })]) {
      await expect(synchronizeAnnotations(db, draft.owner, draft.edition, async () => response)).rejects.toThrow();
      expect(await db.annotationOutbox.count()).toBe(1);
    }
  } finally {
    vi.unstubAllGlobals();
  }
});
