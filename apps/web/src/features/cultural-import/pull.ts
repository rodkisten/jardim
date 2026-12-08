import { z } from 'zod';
import { culturalLibrary } from './library';

const record = z.object({
  id: z.string().min(1).max(4096),
  provider: z.enum(['spotify', 'netflix']),
  kind: z.enum(['track', 'episode', 'audiobook', 'video']),
  timestamp: z.iso.datetime(),
  durationMs: z.number().int().nonnegative(),
  title: z.string(),
  creator: z.string().optional(),
  album: z.string().optional(),
  uri: z.string().optional(),
  profile: z.string().optional(),
});
const page = z.object({ records: z.array(record).max(100), nextAfter: z.string().nullable() });
const cursorKey = 'jardim-cultural-pull-cursor';

export async function pullCulturalLibrary(allowed: () => boolean): Promise<number> {
  let count = 0;
  let after = localStorage.getItem(cursorKey) ?? '';
  for (let i = 0; i < 10 && allowed() && navigator.onLine; i++) {
    const response = await fetch('/v2/cultural-import?' + new URLSearchParams({ after }), {
      credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) throw new Error('Cultural pull unavailable');
    const result = page.parse(await response.json());
    if (result.nextAfter === after) throw new Error('Invalid cultural cursor');
    await culturalLibrary.transaction('rw', culturalLibrary.plays, async () => {
      await culturalLibrary.plays.bulkPut(result.records.map(play => ({ ...play, syncState: 'synced' as const })));
    });
    count += result.records.length;
    if (result.nextAfter === null) {
      localStorage.removeItem(cursorKey);
      break;
    }
    after = result.nextAfter;
    localStorage.setItem(cursorKey, after);
  }
  return count;
}
