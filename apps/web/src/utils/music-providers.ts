import { z } from 'zod';
import { listeningSchema, type LocalListening } from './music-insights-local';

export const musicProviders = {
  spotify: { history: true, metadata: true, acoustic: 'restricted' },
  lastfm: { history: true, metadata: true, acoustic: false },
  musicbrainz: { history: false, metadata: true, acoustic: false },
  essentia: { history: false, metadata: false, acoustic: 'local-audio' },
} as const;

const spotifyPage = z.object({ items: z.array(z.object({
  played_at: z.string().datetime({ offset: true }),
  track: z.object({ id: z.string().min(1), name: z.string(), artists: z.array(z.object({ name: z.string() })).min(1), album: z.object({ name: z.string() }).optional() }),
})).max(50) });
const lastfmPage = z.object({ recenttracks: z.object({ track: z.array(z.object({
  name: z.string(), artist: z.object({ '#text': z.string() }), album: z.object({ '#text': z.string() }).optional(),
  date: z.object({ uts: z.string().regex(/^\d+$/) }).optional(),
})).max(201) }) });
const normalize = (s: string) => s.trim().normalize('NFC').toLocaleLowerCase('pt-BR');
async function stableId(provider: string, timestamp: string, track: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([provider, timestamp, track])));
  return provider + ':api:' + Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
}
async function event(provider: 'spotify' | 'lastfm', occurredAt: string, trackId: string, title: string, artist: string, album?: string): Promise<LocalListening> {
  return listeningSchema.parse({ id: await stableId(provider, occurredAt, trackId), provider, occurredAt, trackId, title, artist, album, artistIds: [normalize(artist)], localDate: occurredAt.slice(0, 10), timeBasis: 'utc', source: 'playback' });
}
export async function normalizeSpotifyRecent(raw: unknown) {
  return Promise.all(spotifyPage.parse(raw).items.map(row => event('spotify', new Date(row.played_at).toISOString(), 'spotify:track:' + row.track.id, row.track.name, row.track.artists[0].name, row.track.album?.name)));
}
export async function normalizeLastfmRecent(raw: unknown) {
  return Promise.all(lastfmPage.parse(raw).recenttracks.track.filter(row => row.date).map(row => {
    const artist = row.artist['#text'];
    return event('lastfm', new Date(Number(row.date!.uts) * 1000).toISOString(), JSON.stringify([normalize(artist), normalize(row.name)]), row.name, artist, row.album?.['#text']);
  }));
}
