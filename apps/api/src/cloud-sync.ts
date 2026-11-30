import { z } from '@rodkisten/jardim-contracts';
const collection = z.enum(['astro_profiles','oracle_prompts','oracle_history','music_listening','music_checkpoints']);
type SyncEnv = Env & { NEON_DATABASE_URL?: string };
export async function cloudSyncStatus(env: SyncEnv) {
  return Response.json({ configured: !!env.NEON_DATABASE_URL, collections: collection.options, protocol: 1, ready: false }, { headers: { 'Cache-Control': 'private, no-store' } });
}
