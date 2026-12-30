import { useEffect, useRef, useState } from "react";
import { Music, Film } from "lucide-react";
import { getCachedLinkSync, loadLink } from "../../utils/link-cache";
import { spotifyAlbumArtworkHref } from "../../utils/spotify-artwork";
import type { CulturalPlay } from "./parsers";

export function CulturalArtwork({ play, albumId, enabled = true }: { play: CulturalPlay; albumId?: string; enabled?: boolean }) {
  const root = useRef<HTMLSpanElement>(null);
  const [source, setSource] = useState("");
  const [failedAlbum, setFailedAlbum] = useState<string>();
  const match = /^spotify:(track|episode):([A-Za-z0-9]{22})$/.exec(
    play.uri ?? "",
  );
  const trackHref = match
    ? "https://open.spotify.com/" + match[1] + "/" + match[2]
    : "";
  const albumHref = match?.[1] === "track" ? spotifyAlbumArtworkHref(albumId) : undefined;
  const href = albumHref && failedAlbum !== albumHref ? albumHref : trackHref;
  useEffect(() => {
    setSource("");
    if (!enabled || !href || !root.current) return;
    const controller = new AbortController();
    let objectUrl = "";
    const accept = (metadata: Awaited<ReturnType<typeof loadLink>>) => {
      if (controller.signal.aborted || !metadata) return;
      if (metadata.imageAsset && navigator.onLine) {
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        objectUrl = "";
        setSource(metadata.imageAsset + "?preset=preview");
      }
      else if (metadata.image) {
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        objectUrl = URL.createObjectURL(metadata.image);
        setSource(objectUrl);
      }
    };
    accept(getCachedLinkSync(href));
    const load = async () => {
      const metadata = await loadLink(href, controller.signal, false, accept);
      if (controller.signal.aborted) return;
      if (href === albumHref && !metadata?.imageAsset && !metadata?.image) {
        setFailedAlbum(albumHref);
        return;
      }
      accept(metadata);
    };
    if (typeof IntersectionObserver === "undefined") {
      void load().catch(() => undefined);
      return () => {
        controller.abort();
        if (objectUrl) URL.revokeObjectURL(objectUrl);
      };
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          void load().catch(() => undefined);
        }
      },
      { rootMargin: "240px" },
    );
    observer.observe(root.current);
    return () => {
      observer.disconnect();
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [href, albumHref, enabled]);
  const Icon = play.provider === "spotify" ? Music : Film;
  return (
    <span
      ref={root}
      className="relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-muted"
    >
      <Icon className="size-5 text-muted-foreground" aria-hidden="true" />
      {source && (
        <img
          src={source}
          alt=""
          loading="lazy"
          decoding="async"
          className="absolute inset-0 size-full object-cover"
          onError={() => {
            setSource("");
            if (href === albumHref) setFailedAlbum(albumHref);
          }}
        />
      )}
    </span>
  );
}
