import { Music, Film } from "lucide-react";
import { useNearViewport } from "../../hooks/useNearViewport";
import { spotifyMediaRoute } from "../../utils/cultural-link";
import { spotifyAlbumArtworkHref } from "../../utils/spotify-artwork";
import { spotifyPrefetchMargin } from "../../utils/spotify-prefetch";
import { useLinkPreviewState } from "../media/use-spotify-preview";
import { useSpotifyCover } from "../media/use-spotify-cover";
import type { CulturalPlay } from "./parsers";

export function CulturalArtwork({ play, albumId, enabled = true }: { play: CulturalPlay; albumId?: string; enabled?: boolean }) {
  const { ref, ready } = useNearViewport<HTMLSpanElement>(spotifyPrefetchMargin());
  const media = spotifyMediaRoute(play.uri ?? "");
  const href = media?.href ?? "";
  const verifiedAlbum = media?.kind === "track" ? albumId : undefined;
  const active = enabled && ready && !!href;
  const albumHref = spotifyAlbumArtworkHref(verifiedAlbum);
  const album = useLinkPreviewState(albumHref ?? "", active && !!albumHref);
  const albumCover = useSpotifyCover(albumHref ?? "", album.entry, undefined, active && !!albumHref);
  const track = useLinkPreviewState(href, active && (!albumHref || (album.settled && !albumCover.source)));
  const trackCover = useSpotifyCover(href, track.entry, undefined, active);
  const selected = albumCover.source ? albumCover : trackCover;
  const Icon = play.provider === "spotify" ? Music : Film;
  return (
    <span ref={ref} className="relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-muted">
      <Icon className="size-5 text-muted-foreground" aria-hidden="true" />
      {selected.source && (
        <img src={selected.source} alt="" loading="lazy" decoding="async"
          className="absolute inset-0 size-full object-cover" onLoad={selected.onLoad} onError={selected.onError} />
      )}
    </span>
  );
}
