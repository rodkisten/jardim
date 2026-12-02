import { syncDB } from './cloud-sync';
export async function resolveCloudConflict(
  key: string,
  revision: string,
  choice: 'local' | 'remote',
) {
  if (!navigator.locks) throw new Error('Lock unavailable');
  return navigator.locks.request('jardim-cloud-sync', () =>
    syncDB.transaction('rw', syncDB.outbox, syncDB.remote, syncDB.archive, async () => {
      const item = await syncDB.outbox.get(key);
      if (!item || (item.state !== 'conflict' && item.state !== 'paused'))
        throw new Error('Conflict changed');
      const remote = await syncDB.remote.get([item.collection, item.id]);
      if (!remote || remote.revision !== revision) throw new Error('Remote changed');
      const next = Number(revision);
      if (!Number.isSafeInteger(next) || next < 1) throw new Error('Invalid revision');
      await syncDB.archive.add({ ...item, key: crypto.randomUUID(), archivedAt: Date.now() });
      if (choice === 'local') {
        // A changed expected revision is a new mutation, never reuse its receipt ID.
        await syncDB.outbox.add({
          ...item,
          key: crypto.randomUUID(),
          expectedRevision: next,
          state: 'pending',
          attempts: 0,
          nextAt: Date.now(),
        });
        await syncDB.outbox.delete(key);
      } else {
        await syncDB.outbox.update(key, { state: 'paused' });
      }
    }),
  );
}
