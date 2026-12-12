import 'fake-indexeddb/auto';
import { afterEach, expect, test } from 'vitest';
import { GardenDB } from '@rodkisten/jardim-local-db';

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
