import Dexie, { type Table } from "dexie";

export type TmdbTitle = {
  id: number;
  type: "movie" | "tv";
  title: string;
  description: string;
  poster?: string;
  backdrop?: string;
  cast: { name: string; character?: string }[];
};
type Entry = { imdbId: string; result: TmdbTitle | null; updatedAt: number };
class TmdbCache extends Dexie {
  entries!: Table<Entry, string>;
  constructor() {
    super("jardim-tmdb-cache");
    this.version(1).stores({ entries: "imdbId,updatedAt" });
  }
}
const cache = new TmdbCache();

export function imdbId(url: string) {
  try {
    const parsed = new URL(url);
    if (!["imdb.com", "www.imdb.com", "m.imdb.com"].includes(parsed.hostname))
      return undefined;
    return parsed.pathname.match(/^\/title\/(tt\d{7,12})(?:\/|$)/)?.[1];
  } catch {
    return undefined;
  }
}

export async function loadTmdb(id: string, signal: AbortSignal) {
  const cached = await cache.entries.get(id).catch(() => undefined);
  if (
    cached &&
    (!navigator.onLine ||
      Date.now() - cached.updatedAt < (cached.result ? 7 : 1) * 86400000)
  )
    return cached.result;
  if (!navigator.onLine) return null;
  try {
    const response = await fetch("/v2/tmdb/imdb?id=" + encodeURIComponent(id), {
      signal,
    });
    if (!response.ok) throw Error("TMDB unavailable");
    const { result } = (await response.json()) as { result: TmdbTitle | null };
    await cache.entries
      .put({ imdbId: id, result, updatedAt: Date.now() })
      .catch(() => undefined);
    return result;
  } catch (error) {
    if (signal.aborted) throw error;
    return cached?.result ?? null;
  }
}
