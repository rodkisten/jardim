import { expect, test } from 'vitest';
import {
  writeComposerJournal,
  readComposerJournal,
  acknowledgeComposerJournal,
} from '../apps/web/src/utils/composer-journal';
import type { ComposerSnapshot } from '../apps/web/src/utils/composer-store';

test('older saves cannot acknowledge newer emergency text', () => {
  const entries = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return entries.size;
    },
    key: (index) => [...entries.keys()][index] ?? null,
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => {
      entries.set(key, value);
    },
    removeItem: (key) => {
      entries.delete(key);
    },
    clear: () => entries.clear(),
  };
  const snapshot: ComposerSnapshot = {
    id: 'current',
    draft: { title: '', body: 'First', tags: '', document: null },
    attachments: [],
  };
  const first = writeComposerJournal(snapshot, 'base', storage);
  const second = writeComposerJournal(
    {
      ...snapshot,
      draft: { ...snapshot.draft, body: 'Latest' },
    },
    'base',
    storage,
  );
  expect(first).toBeTruthy();
  expect(second).toBeTruthy();
  acknowledgeComposerJournal(first, storage);
  expect(readComposerJournal(storage)?.draft.body).toBe('Latest');
  expect(readComposerJournal(storage)?.revision).toBe('base');
  acknowledgeComposerJournal(second, storage);
  expect(readComposerJournal(storage)).toBeUndefined();
});
