import { spotifyJson } from "./spotify-request";
import { fetchProtocol } from "@rodkisten/jardim-local-db/transport";
import { ingestProviderHistory } from "./music-providers";
import { musicDB } from "./music-insights-local";
import { z } from "zod";

type Provider = "spotify" | "lastfm";
type Mode = "recent" | "backfill";
const active = new Set<Provider>();

export async function syncMusicHistory(
  provider: Provider,
  mode: Mode = "recent",
) {
  if (active.has(provider)) throw Error("Sincronização em andamento");
  active.add(provider);
  try {
    const checkpoint = await musicDB.syncCheckpoints.get(provider);
    if (mode === "backfill" && checkpoint?.complete)
      return { added: 0, duplicates: 0, pages: 0, complete: true };
    const backfillTo = checkpoint?.backfillTo ?? Math.floor(Date.now() / 1000);
    const windowTo =
      mode === "backfill" ? backfillTo : Math.floor(Date.now() / 1000);
    const watermark = checkpoint?.recentWatermark;
    const resumeRecent = provider === "spotify" && mode === "recent";
    let newest = resumeRecent ? checkpoint?.recentNewest ?? watermark : watermark;
    let cursor =
      mode === "backfill" && (provider !== "lastfm" || checkpoint?.backfillTo)
        ? checkpoint?.cursor
        : resumeRecent ? checkpoint?.recentCursor : undefined;
    let added = 0,
      duplicates = 0,
      pages = 0,
      complete = false;
    const visited = new Set<string>(cursor ? [cursor] : []);
    const signal = AbortSignal.timeout(60000);
    for (let i = 0; i < 5; i++) {
      const params = new URLSearchParams();
      if (cursor)
        params.set(provider === "spotify" ? "before" : "page", cursor);
      if (provider === "lastfm") {
        params.set("to", String(windowTo));
        if (mode === "recent" && watermark)
          params.set(
            "from",
            String(Math.max(0, Math.floor(Date.parse(watermark) / 1000) - 60)),
          );
      }
      const path = "/v2/" + provider + "/history?" + params.toString();
      const raw: unknown = provider === "spotify"
        ? await spotifyJson(path, signal, -1)
        : await fetchProtocol(path, { signal }).then((response) => {
          if (!response.ok) throw Error("Provider indisponível");
          return response.json();
        });
      const next = z
        .object({
          before: z.string().optional(),
          nextPage: z.number().int().positive().nullable().optional(),
        })
        .parse(raw);
      const result = await ingestProviderHistory(provider, raw);
      const timestamps =
        provider === "spotify"
          ? z
              .object({ items: z.array(z.object({ played_at: z.string() })) })
              .parse(raw)
              .items.map((item) => new Date(item.played_at).toISOString())
          : z
              .object({
                recenttracks: z.object({
                  track: z.array(
                    z.object({
                      date: z.object({ uts: z.string() }).optional(),
                    }),
                  ),
                }),
              })
              .parse(raw)
              .recenttracks.track.flatMap((item) =>
                item.date
                  ? [new Date(Number(item.date.uts) * 1000).toISOString()]
                  : [],
              );
      for (const timestamp of timestamps)
        if (!newest || timestamp > newest) newest = timestamp;
      added += result.added;
      duplicates += result.duplicates;
      pages++;
      cursor =
        provider === "spotify"
          ? next.before
          : next.nextPage
            ? String(next.nextPage)
            : undefined;
      complete =
        !cursor ||
        (mode === "recent" &&
          !!watermark &&
          timestamps.some((timestamp) => timestamp <= watermark));
      if (cursor && visited.has(cursor)) throw Error("Cursor repetido");
      if (mode === "backfill") {
        await musicDB.syncCheckpoints.put({
          ...checkpoint,
          provider,
          cursor,
          complete,
          backfillTo,
          updatedAt: new Date().toISOString(),
        });
      }
      if (resumeRecent) {
        await musicDB.syncCheckpoints.put({
          ...checkpoint,
          provider,
          complete: checkpoint?.complete ?? false,
          updatedAt: checkpoint?.updatedAt ?? new Date().toISOString(),
          lastRecentAt: new Date().toISOString(),
          recentWatermark: complete ? newest : watermark,
          recentCursor: complete ? undefined : cursor,
          recentNewest: complete ? undefined : newest,
        });
      }
      if (complete) break;
      if (cursor) visited.add(cursor);
    }
    if (mode === "recent" && !resumeRecent) {
      await musicDB.syncCheckpoints.put({
        ...checkpoint,
        provider,
        cursor: checkpoint?.cursor,
        complete: checkpoint?.complete ?? false,
        updatedAt: checkpoint?.updatedAt ?? new Date().toISOString(),
        lastRecentAt: new Date().toISOString(),
        recentWatermark: complete ? newest : watermark,
      });
    }
    return { added, duplicates, pages, complete };
  } finally {
    active.delete(provider);
  }
}

export async function resetMusicBackfill(provider: Provider) {
  if (active.has(provider)) throw Error("Sincronização em andamento");
  await musicDB.syncCheckpoints.delete(provider);
}
