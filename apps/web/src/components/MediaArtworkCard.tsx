import "./ui/surface-shapes.css";
import "./timeline-presence.css";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { useNearViewport } from "../hooks/useNearViewport";
import { Music2, Video } from "lucide-react";
import { ambientSeed } from "../utils/ambient-seed";
import { getCachedLinkSync, loadLink, type LinkMetadata } from "../utils/link-cache";
import { readSpotifyAlbumHints } from "../utils/spotify-artwork";
import { canPrefetchSpotify, spotifyPrefetchMargin } from "../utils/spotify-prefetch";
import { startSpotifyNavigation } from "../utils/spotify-performance";
import { useSpotifyCover } from "../features/media/use-spotify-cover";
import { musicDB } from "../utils/music-insights-local";
import { spotifyMediaRoute } from "../utils/cultural-link";
import { spotifyPreviewAlbum } from "../utils/spotify-preview-album";


export function MediaArtworkCard({
  href,
  title,
  subtitle,
  provider = "Spotify",
  lookupListening = true,
  ambientIdentity,
}: {
  href: string;
  title?: string;
  subtitle?: string;
  provider?: string;
  lookupListening?: boolean;
  ambientIdentity?: string;
}) {
  const router = useRouter();
  const media = spotifyMediaRoute(href);
  const trackId = media?.kind === "track" ? media.id : undefined;
  const { ref, ready } = useNearViewport<HTMLAnchorElement>(media ? spotifyPrefetchMargin() : "240px");
  const [metadata, setMetadata] = useState<LinkMetadata | undefined>(() => getCachedLinkSync(href));
  const [albumHint, setAlbumHint] = useState<{ href: string; id?: string }>();
  const [metadataSettled, setMetadataSettled] = useState(false);
  const [listening, setListening] = useState<{
    artist: string;
    album?: string;
  }>();
  const [backdropFailed, setBackdropFailed] = useState(false);
  const [backdropReady, setBackdropReady] = useState(false);
  const [assetFailed, setAssetFailed] = useState(false);
  const [imageHidden, setImageHidden] = useState(false);

  // Dispara busca no IndexedDB e cache/rede em paralelo
  useEffect(() => {
    if (!ready) return;

    let active = true;
    const controller = new AbortController();

    setMetadata(getCachedLinkSync(href));
    if (trackId) {
      const uri = `spotify:track:${trackId}`;
      void readSpotifyAlbumHints([uri]).then((hints) => {
        if (active) setAlbumHint({ href, id: hints.get(uri) });
      });
    }
    setMetadataSettled(false);
    setListening(undefined);
    setBackdropFailed(false);
    setBackdropReady(false);
    setAssetFailed(false);
    setImageHidden(false);

    if (trackId && lookupListening && !subtitle) {
      void musicDB.listening
        .where("trackId")
        .equals(`spotify:track:${trackId}`)
        .first()
        .then((row) => {
          if (active) setListening(row);
        })
        .catch(() => {});
    }

    const load = () => void loadLink(media?.href ?? href, controller.signal, false, (value) => {
      if (!controller.signal.aborted) setMetadata(value);
    })
      .then((value) => {
        if (!controller.signal.aborted) setMetadata(value);
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setMetadataSettled(true);
      });

    load();
    if (media?.href) window.addEventListener("online", load);
    return () => {
      window.removeEventListener("online", load);
      active = false;
      controller.abort();
    };
  }, [href, trackId, media?.href, lookupListening, subtitle, ready, ambientIdentity]);

  // Gera a ObjectURL sem disparar re-render extra
  const blobUrl = useMemo(() => {
    if (media || !metadata?.image) return "";
    return URL.createObjectURL(metadata.image);
  }, [metadata?.image, !!media]);

  useEffect(() => {
    return () => {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [blobUrl]);

  const spotifyCover = useSpotifyCover(media?.href ?? "", metadata?.url === media?.href ? metadata : undefined, albumHint?.href === href ? albumHint.id : undefined, !!media && ready);
  const backdrop = media ? spotifyCover.asset : metadata?.imageAsset;
  useEffect(() => {
    setBackdropFailed(false);
    setBackdropReady(false);
  }, [backdrop]);
  const image = media ? spotifyCover.source : imageHidden
    ? ""
    : (!assetFailed && metadata?.imageAsset) || blobUrl;

  const seed = ambientSeed(ambientIdentity ?? href);
  const isMetadataLoading = !metadataSettled && !metadata;
  const isAmbientLoading =
    !backdropReady && !backdropFailed && (!metadataSettled || !!backdrop);

  const resolvedTitle = title || metadata?.title;
  const preview = trackId ? spotifyPreviewAlbum(metadata?.description) : undefined;
  const resolvedSubtitle =
    subtitle ||
    [listening?.artist || preview?.artist, listening?.album || preview?.album].filter(Boolean).join(" · ");
  const preload = () => {
    if (!media || !canPrefetchSpotify()) return;
    if (media.kind === "track") void router.preloadRoute({ to: "/media/track/$id", params: { id: media.id } });
    else void router.preloadRoute({ to: "/media/$kind/$id", params: { kind: media.kind, id: media.id } });
  };
  return (
    <a
      ref={ref}
      data-artwork-ready={ready}
      href={media?.path ?? href}
      onPointerEnter={() => {
        if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) preload();
      }}
      onFocus={preload}
      onClick={(event) => {
        if (!media || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
        event.preventDefault();
        startSpotifyNavigation(media.path);
        if (media.kind === "track") void router.navigate({ to: "/media/track/$id", params: { id: media.id } });
        else void router.navigate({ to: "/media/$kind/$id", params: { kind: media.kind, id: media.id } });
      }}
      target={media ? undefined : "_blank"}
      rel="noopener noreferrer"
      className="jardim-artwork-entry relative isolate flex min-w-0 items-center gap-4 overflow-hidden jardim-squircle [--squircle-radius:22px] p-4 text-white focus-visible:outline focus-visible:outline-primary"
      style={{ backgroundColor: "#252525" }}
    >
      {/* Skeleton pulsando no fundo enquanto o ambient não carrega */}
      {isAmbientLoading && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 animate-pulse bg-white/[0.04] backdrop-blur-md"
        />
      )}

      {/* Imagem backdrop original (?preset=ambient) */}
      {backdrop && !backdropFailed && (
        <img
          src={`${backdrop}?preset=ambient&seed=${seed}`}
          onLoad={() => setBackdropReady(true)}
          onError={() => setBackdropFailed(true)}
          alt=""
          loading="lazy"
          decoding="async"
          data-loaded={backdropReady}
          className={`jardim-artwork-ambient pointer-events-none absolute inset-0 -z-10 size-full object-cover transition-opacity duration-300 ${
            backdropReady ? "opacity-100" : "opacity-0"
          }`}
        />
      )}

      <span className="pointer-events-none absolute inset-0 -z-10 bg-black/25" />

      {/* Capa com skeleton sutil enquanto a imagem não aparece */}
      <span
        className={`relative grid size-20 shrink-0 place-items-center overflow-hidden jardim-squircle [--squircle-radius:12px] bg-black/30 shadow-lg ${
          !image && isMetadataLoading ? "animate-pulse bg-white/[0.06]" : ""
        }`}
      >
        {provider === "Spotify" ? (
          <Music2 aria-hidden="true" className="size-6 text-white/70" />
        ) : (
          <Video aria-hidden="true" className="size-6 text-white/70" />
        )}

        {image && (
          <img
            src={image}
            alt=""
            loading="eager"
            fetchPriority="auto"
            decoding="async"
            className="absolute inset-0 size-full object-cover"
            onLoad={media ? spotifyCover.onLoad : undefined}
            onError={() => {
              if (media) { spotifyCover.onError(); return; }
              if (!assetFailed && metadata?.imageAsset) {
                setAssetFailed(true);
              } else {
                setImageHidden(true);
              }
            }}
          />
        )}
      </span>

      {/* Textos com skeleton quase transparente durante o fetch */}
      <span className="min-w-0 flex-1 space-y-1.5">
        <span className="block text-xs font-medium text-white/70">
          {provider}
        </span>

        {resolvedTitle ? (
          <span className="block break-words text-base font-semibold">
            {resolvedTitle}
          </span>
        ) : isMetadataLoading ? (
          <span
            aria-hidden="true"
            className="block h-5 w-3/4 animate-pulse rounded-md bg-white/[0.07]"
          />
        ) : (
          <span className="block break-words text-base font-semibold">
            Abrir mídia
          </span>
        )}

        {resolvedSubtitle ? (
          <span className="block break-words text-sm text-white/90">
            {resolvedSubtitle}
          </span>
        ) : (
          isMetadataLoading && (
            <span
              aria-hidden="true"
              className="block h-4 w-1/2 animate-pulse rounded-md bg-white/[0.05]"
            />
          )
        )}

        <span className="block text-xs text-white/80">
          {media ? "Explorar mídia →" : `Abrir no ${provider} ↗` }
        </span>
      </span>
    </a>
  );
}
