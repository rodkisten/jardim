import { fetchProtocol } from '@rodkisten/jardim-local-db/transport';
import { ingestProviderHistory } from './music-providers';
import { musicDB } from './music-insights-local';
import { z } from 'zod';

type Provider = 'spotify' | 'lastfm';
type Mode = 'recent' | 'backfill';
const active = new Set<Provider>();

export async function syncMusicHistory(provider: Provider, mode: Mode = 'recent') {
  if (active.has(provider)) throw Error('Sincronização em andamento');
  active.add(provider);
  try {
    const checkpoint = await musicDB.syncCheckpoints.get(provider);
    if (mode === 'backfill' && checkpoint?.complete) return { added: 0, duplicates: 0, pages: 0, complete: true };
    let cursor = mode === 'backfill' ? checkpoint?.cursor : undefined;
    let added = 0, duplicates = 0, pages = 0, complete = false;
    const visited = new Set<string>(cursor ? [cursor] : []);
    const signal = AbortSignal.timeout(60000);
    for (let i = 0; i < 5; i++) {
      const path = '/v2/' + provider + '/history' + (cursor ? '?' + new URLSearchParams({ [provider === 'spotify' ? 'before' : 'page']: cursor }) : '');
      const response = await fetchProtocol(path, { signal });
      if (!response.ok) throw Error('Provider indisponível');
      const raw: unknown = await response.json();
      const next = z.object({ before: z.string().optional(), nextPage: z.number().int().positive().nullable().optional() }).parse(raw);
      const result = await ingestProviderHistory(provider, raw);
      added += result.added;
      duplicates += result.duplicates;
      pages++;
      cursor = provider === 'spotify' ? next.before : next.nextPage ? String(next.nextPage) : undefined;
      complete = !cursor;
      if (cursor && visited.has(cursor)) throw Error('Cursor repetido');
      if (mode === 'backfill') {
        await musicDB.syncCheckpoints.put({ ...checkpoint, provider, cursor, complete, updatedAt: new Date().toISOString() });
      }
      if (!cursor) break;
      visited.add(cursor);
    }
    if (mode === 'recent') {
      await musicDB.syncCheckpoints.put({ provider, cursor: checkpoint?.cursor, complete: checkpoint?.complete ?? false, updatedAt: checkpoint?.updatedAt ?? new Date().toISOString(), lastRecentAt: new Date().toISOString() });
    }
    return { added, duplicates, pages, complete };
  } finally { active.delete(provider); }
}

export async function resetMusicBackfill(provider: Provider) {
  if (active.has(provider)) throw Error('Sincronização em andamento');
  await musicDB.syncCheckpoints.delete(provider);
}
