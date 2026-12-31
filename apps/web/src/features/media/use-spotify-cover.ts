import { useEffect, useRef, useState } from "react";
import { recoverSpotifyArtwork, type LinkMetadata } from "../../utils/link-cache";
import { spotifyAlbumArtworkHref } from "../../utils/spotify-artwork";
import { useLinkPreviewState } from "./use-spotify-preview";
import { spotifyCount, spotifyTiming } from "../../utils/spotify-performance";

function useBlobUrl(blob?: Blob) {
  const [entry, setEntry] = useState<{ blob: Blob; url: string }>();
  useEffect(() => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    setEntry({ blob, url });
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return entry?.blob === blob ? entry?.url : undefined;
}

/** Share only verified album IDs. A broken asset never hides a usable fallback. */
export function useSpotifyCover(
  href: string,
  metadata: LinkMetadata | undefined,
  albumId?: string,
  enabled = true,
  external?: string,
) {
  const albumHref = spotifyAlbumArtworkHref(albumId);
  const album = useLinkPreviewState(albumHref ?? "", enabled && !!albumHref && albumHref !== href);
  const [failed, setFailed] = useState<{ href: string; sources: string[] }>();
  const [recovered, setRecovered] = useState<LinkMetadata>();
  const preferRecovered = (key: string | undefined, entry?: LinkMetadata) =>
    recovered && recovered.url === key && recovered.updatedAt > (entry?.updatedAt ?? 0) ? recovered : entry;
  const albumEntry = preferRecovered(albumHref, album.entry);
  const trackEntry = preferRecovered(href, metadata);
  const albumBlob = useBlobUrl(enabled ? albumEntry?.image : undefined);
  const trackBlob = useBlobUrl(enabled ? trackEntry?.image : undefined);
  const failures = failed?.href === href ? failed.sources : [];
  const [online, setOnline] = useState(() => typeof navigator === "undefined" || navigator.onLine);
  useEffect(() => {
    const up = () => { setOnline(true); setFailed(undefined); };
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);
  const candidates = [
    { source: online ? albumEntry?.imageAsset : undefined, key: albumHref },
    { source: albumBlob },
    { source: online ? trackEntry?.imageAsset : undefined, key: href },
    { source: trackBlob },
    { source: online ? external : undefined },
  ];
  const selected = enabled ? candidates.find(({ source }) => source && !failures.includes(source)) : undefined;
  const source = selected?.source;
  const timing = useRef({ start: performance.now(), reported: false });
  useEffect(() => {
    timing.current = { start: performance.now(), reported: false };
  }, [href, enabled]);
  const onLoad = () => {
    if (!enabled || timing.current.reported) return;
    timing.current.reported = true;
    spotifyTiming("artwork.ready", timing.current.start);
    if (failures.length) spotifyCount("artwork.fallback");
  };
  const onError = () => {
    if (!source) return;
    spotifyCount("artwork.error");
    setFailed((previous) => ({
      href,
      sources: [...(previous?.href === href ? previous.sources : []), source],
    }));
    if (selected?.key) {
      void recoverSpotifyArtwork(selected.key).then((fresh) => {
        if (fresh) setRecovered(fresh);
      }).catch(() => undefined);
    }
  };
  return { source, asset: selected?.key ? source : undefined, onError, onLoad, albumSettled: album.settled };
}
