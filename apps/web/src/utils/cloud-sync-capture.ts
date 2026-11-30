import { syncDB, enqueueSync } from './cloud-sync';
import { astroDB } from './astro-db';
import { promptDB } from './oracle-prompts';
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string,unknown>;
    return '{' + Object.keys(record).filter(key => record[key] !== undefined).sort().map(key => JSON.stringify(key)+':'+canonical(record[key])).join(',') + '}';
  }
  return JSON.stringify(value) ?? 'null';
}
// Only capture edits to records previously acknowledged by a successful push.
// Never infer an edit from an unrelated remote cache entry.
export async function captureLocalChanges() {
  if (!navigator.locks) throw new Error('Lock unavailable');
  return navigator.locks.request('jardim-cloud-sync',async () => {
    let staged = 0;
    for (const collection of ['astro_profiles','oracle_prompts'] as const) {
      const baseline = await syncDB.baseline.where('collection').equals(collection).toArray();
      for (const record of baseline) {
        if (record.deleted || await syncDB.outbox.where('[collection+id]').equals([collection,record.id]).count()) continue;
        const row = collection === 'astro_profiles' ? await astroDB.profiles.get(record.id) : record.id === 'astro' || record.id === 'faith' ? await promptDB.prompts.get(record.id) : undefined;
        // Missing local records are not automatically interpreted as deletions.
        if (!row || canonical(row) === canonical(record.payload)) continue;
        const revision = Number(record.revision);
        if (!Number.isSafeInteger(revision) || revision < 1) continue;
        await enqueueSync({collection,id:record.id,expectedRevision:revision,deleted:false,payload:{...row}});
        staged++;
      }
    }
    return staged;
  });
}
