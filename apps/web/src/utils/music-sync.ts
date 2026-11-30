import { fetchProtocol } from '@rodkisten/jardim-local-db/transport';
import { ingestProviderHistory } from './music-providers';
import { z } from 'zod';

export async function syncMusicHistory(provider: 'spotify' | 'lastfm') {
  let cursor: string | undefined;
  let added = 0, duplicates = 0, pages = 0;
  const visited = new Set<string>();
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
    if (!cursor || visited.has(cursor)) break;
    visited.add(cursor);
  }
  return { added, duplicates, pages };
}
