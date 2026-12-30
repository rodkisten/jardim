import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import type { Memory } from "@rodkisten/jardim-contracts";
import { fetchSpotifyTrack } from "../../../utils/music-providers";
import { getCachedLinkSync, loadLink } from "../../../utils/link-cache";
import { spotifyPreviewAlbum } from "../../../utils/spotify-preview-album";
import {
  musicDB,
  type LocalListening,
} from "../../../utils/music-insights-local";
import { spotifyTracks } from "../../../utils/timeline-spotify";

type Album = { artist: string; album: string };
type AlbumResult = { signature: string; albums: ReadonlyMap<string, Album> };
const emptyAlbums: ReadonlyMap<string, Album> = new Map();
const metadataBudgetMs = 8_000;

async function readListening(urls: string[]) {
  const grouped = new Map<string, LocalListening[]>();
  if (!urls.length) return grouped;
  try {
    const ids = urls.map((href) => "spotify:track:" + href.split("/").pop());
    const rows = await musicDB.listening.where("trackId").anyOf(ids).toArray();
    for (const row of rows) {
      const list = grouped.get(row.trackId) ?? [];
      list.push(row);
      grouped.set(row.trackId, list);
    }
  } catch {
    // Listening history is optional; the original memories remain readable.
    return grouped;
  }
  return grouped;
}

async function readAlbum(href: string, signal: AbortSignal) {
  const cached = spotifyPreviewAlbum(getCachedLinkSync(href)?.description);
  if (cached) return cached;
  try {
    const track = await fetchSpotifyTrack(href.split("/").pop()!, signal);
    return {
      artist: track.artists.map((artist) => artist.name).join(", "),
      album: track.album.name,
    };
  } catch {
    if (signal.aborted) return undefined;
    try {
      const preview = await loadLink(href, signal);
      return spotifyPreviewAlbum(preview?.description);
    } catch {
      return undefined;
    }
  }
}

function nearestListening(memory: Memory, rows: LocalListening[] | undefined) {
  const time = Date.parse(memory.createdAt);
  let closest: LocalListening | undefined;
  let bestDistance = 30 * 60_000;
  for (const row of rows ?? []) {
    const distance = Math.abs(Date.parse(row.occurredAt) - time);
    if (distance <= bestDistance && (!closest || distance < bestDistance)) {
      closest = row;
      bestDistance = distance;
    }
  }
  return closest;
}

export function useTimelineSpotifyMetadata(memories: Memory[]) {
  const signature = JSON.stringify(
    [...new Set(memories.flatMap(spotifyTracks))],
  );
  const urls = useMemo(() => JSON.parse(signature) as string[], [signature]);
  const listening = useLiveQuery(() => readListening(urls), [signature]);
  const localAlbums = useMemo(() => {
    const albums = new Map<string, Album>();
    for (const href of urls) {
      const rows = listening?.get("spotify:track:" + href.split("/").pop());
      const row = rows?.find((item) => item.artist && item.album);
      if (row?.album) albums.set(href, { artist: row.artist, album: row.album });
    }
    return albums;
  }, [urls, listening]);
  const unresolvedSignature = JSON.stringify(urls.filter((href) => !localAlbums.has(href)).slice(0, 12));
  const unresolved = useMemo(() => JSON.parse(unresolvedSignature) as string[], [unresolvedSignature]);
  const [result, setResult] = useState<AlbumResult>();
  useEffect(() => {
    if (!listening || !unresolved.length) return;
    const controller = new AbortController();
    const found = new Map<string, Album>();
    const finish = () => {
      if (controller.signal.aborted) return;
      setResult({ signature, albums: new Map(found) });
      controller.abort();
    };
    const timer = setTimeout(finish, metadataBudgetMs);
    void (async () => {
      for (let i = 0; i < unresolved.length && !controller.signal.aborted; i += 3) {
        await Promise.all(
          unresolved.slice(i, i + 3).map(async (href) => {
            const album = await readAlbum(href, controller.signal);
            if (album && !controller.signal.aborted) found.set(href, album);
          }),
        );
      }
      finish();
    })()
      .catch(finish)
      .finally(() => clearTimeout(timer));
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [unresolved, signature, listening !== undefined]);
  return {
    albums: new Map([...(result?.signature === signature ? result.albums : emptyAlbums), ...localAlbums]),
    resolveListening(memory: Memory) {
      const href = spotifyTracks(memory)[0];
      const id = href?.split("/").pop();
      return nearestListening(
        memory,
        id ? listening?.get("spotify:track:" + id) : undefined,
      );
    },
  };
}
