import { z } from '@rodkisten/jardim-contracts';
export const SyncCollection = z.enum(['astro_profiles','oracle_prompts','oracle_history','music_listening','music_checkpoints']);
export const SyncMutation = z.object({
  collection: SyncCollection,
  id: z.string().min(1).max(200),
  expectedRevision: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  deleted: z.boolean(),
  payload: z.record(z.string(), z.unknown()).nullable(),
}).refine(value => value.deleted ? value.payload === null : value.payload !== null);
export const SyncPull = z.object({
  collection: SyncCollection,
  afterId: z.string().max(200).default(''),
  limit: z.number().int().min(1).max(100).default(50),
});
type SyncEnv = Env & { NEON_DATABASE_URL?: string };
export async function cloudSyncStatus(env: SyncEnv) {
  return Response.json({ configured: !!env.NEON_DATABASE_URL, collections: SyncCollection.options, protocol: 1, ready: false }, { headers: { 'Cache-Control': 'private, no-store' } });
}
