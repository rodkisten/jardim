import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import {
  ComposerDB,
  saveComposer,
  loadComposer,
  clearComposer,
} from '../apps/web/src/utils/composer-store';

describe('Composer attachment storage', () => {
  it('keeps attachments separate from draft metadata and clears both stores', async () => {
    const db = new ComposerDB('composer-selective-' + crypto.randomUUID());
    try {
      const initial = await loadComposer(db);
      const attachment = {
        id: 'photo',
        blob: new Blob(['photo']),
        name: 'photo.jpg',
        lastModified: 1,
      };
      const snapshot = { ...initial, attachments: [attachment] };
      await saveComposer(snapshot, db);
      await saveComposer({ ...snapshot, draft: { ...snapshot.draft, body: 'Edited' } }, db);
      expect((await db.drafts.get('current'))?.attachments).toBeUndefined();
      expect(await db.attachments.count()).toBe(1);
      expect((await loadComposer(db)).draft.body).toBe('Edited');
      await saveComposer({ ...snapshot, attachments: [] }, db);
      expect(await db.attachments.count()).toBe(0);
      await clearComposer(db);
      expect(await db.drafts.count()).toBe(0);
    } finally {
      await db.delete();
    }
  });
});
