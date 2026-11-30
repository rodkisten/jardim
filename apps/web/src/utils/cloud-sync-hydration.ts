import { z } from 'zod';
import { syncDB } from './cloud-sync';
import { astroDB } from './astro-db';
import { promptDB } from './oracle-prompts';
export const profileSchema = z.object({
  id: z.string().min(1).max(200), name: z.string().min(1).max(200),
  birthDate: z.iso.date(), birthTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$|^$/),
  city: z.string().max(300), latitude: z.number().min(-90).max(90).nullable(),
  longitude: z.number().min(-180).max(180).nullable(),
  utcOffset: z.string().regex(/^(?:[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00))?$/),
  timezone: z.string().max(100).optional(), self: z.boolean(),
}).refine(p => (p.latitude === null) === (p.longitude === null));
export const promptSchema = z.object({feature:z.enum(['astro','faith']),text:z.string().max(3000)});
export async function hydrateCloudRecords() {
  if (!navigator.locks) throw new Error('Lock unavailable');
  return navigator.locks.request('jardim-cloud-sync',async () => {
    const result = { imported:0, skipped:0, invalid:0 };
    for (const collection of ['astro_profiles','oracle_prompts'] as const) {
      const records = await syncDB.remote.where('collection').equals(collection).toArray();
      for (const record of records) {
        if (record.deleted || await syncDB.outbox.where('[collection+id]').equals([collection,record.id]).count()) { result.skipped++; continue; }
        if (collection === 'astro_profiles') {
          const parsed = profileSchema.safeParse(record.payload);
          if (!parsed.success || parsed.data.id !== record.id) { result.invalid++; continue; }
          const profile = parsed.data;
          const inserted = await astroDB.transaction('rw',astroDB.profiles,async () => {
            if (await astroDB.profiles.get(profile.id)) return false;
            if (profile.self && (await astroDB.profiles.toArray()).some(p => p.self)) return false;
            await astroDB.profiles.add(profile);
            return true;
          });
          if (inserted) result.imported++; else result.skipped++;
        } else {
          const parsed = promptSchema.safeParse(record.payload);
          if (!parsed.success || parsed.data.feature !== record.id) { result.invalid++; continue; }
          const prompt = parsed.data;
          const inserted = await promptDB.transaction('rw',promptDB.prompts,async () => {
            if (await promptDB.prompts.get(prompt.feature)) return false;
            await promptDB.prompts.add(prompt);
            return true;
          });
          if (inserted) result.imported++; else result.skipped++;
        }
      }
    }
    return result;
  });
}
