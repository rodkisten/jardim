import { useEffect, useState } from 'react';
import { useNearViewport } from '../hooks/useNearViewport';
import { Music2, Video } from 'lucide-react';
import { loadLink } from '../utils/link-cache';
import { musicDB } from '../utils/music-insights-local';
export function MediaArtworkCard({
  href,
  title,
  subtitle,
  provider = 'Spotify',
  lookupListening = true,
}: {
  href: string;
  title?: string;
  subtitle?: string;
  provider?: string;
  lookupListening?: boolean;
}) {
  const { ref, ready } = useNearViewport<HTMLAnchorElement>();
  const [metadata, setMetadata] = useState<{ title: string; image?: Blob; imageAsset?: string }>();
  const [listening, setListening] = useState<{ artist: string; album?: string }>();
  useEffect(() => {
    if (!ready) return;
    let active = true;
    setListening(undefined);
    const id = /^https:\/\/open\.spotify\.com\/track\/([A-Za-z0-9]{22})$/.exec(href)?.[1];
    if (id && lookupListening && !subtitle)
      void musicDB.listening
        .where('trackId')
        .equals('spotify:track:' + id)
        .first()
        .then((row) => {
          if (active) setListening(row);
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [href, lookupListening, subtitle, ready]);
  const [image, setImage] = useState('');
  const [color, setColor] = useState('rgb(42, 42, 48)');
  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    setMetadata(undefined);
    void loadLink(href, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setMetadata(value);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [href, ready]);
  useEffect(() => {
    setImage('');
    setColor('rgb(42, 42, 48)');
    if (metadata?.imageAsset) {
      setImage(metadata.imageAsset);
      return;
    }
    if (!metadata?.image) return;
    const url = URL.createObjectURL(metadata.image);
    setImage(url);
    return () => URL.revokeObjectURL(url);
  }, [metadata]);
  return (
    <a
      ref={ref}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="relative isolate flex min-w-0 items-center gap-4 overflow-hidden rounded-2xl p-4 text-white focus-visible:outline focus-visible:outline-primary"
      style={{ backgroundColor: color }}
    >
      {image && (
        <img
          src={image}
          alt=""
          loading="lazy"
          decoding="async"
          className="pointer-events-none absolute inset-0 -z-10 size-full scale-125 object-cover opacity-35 blur-2xl"
        />
      )}
      <span className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-r from-black/75 to-black/50" />
      <span className="relative grid size-20 shrink-0 place-items-center overflow-hidden rounded-lg bg-black/30 shadow-lg">
        {provider === 'Spotify' ? (
          <Music2 aria-hidden="true" className="size-6 text-white/70" />
        ) : (
          <Video aria-hidden="true" className="size-6 text-white/70" />
        )}
        {image && (
          <img
            src={image}
            alt=""
            loading="eager"
            fetchPriority="low"
            decoding="async"
            className="absolute inset-0 size-full object-cover"
            onError={() => {
              if (metadata?.imageAsset === image && metadata.image) {
                setMetadata({ ...metadata, imageAsset: undefined });
              } else setImage('');
            }}
            onLoad={(event) => {
              const canvas = document.createElement('canvas');
              canvas.width = canvas.height = 16;
              const ctx = canvas.getContext('2d');
              if (!ctx) return;
              try {
                ctx.drawImage(event.currentTarget, 0, 0, 16, 16);
                const pixels = ctx.getImageData(0, 0, 16, 16).data;
                const bins = new Map<string, number>();
                for (let i = 0; i < pixels.length; i += 4) {
                  if (pixels[i + 3]! < 128) continue;
                  const rgb = [pixels[i]!, pixels[i + 1]!, pixels[i + 2]!].map(
                    (v) => Math.floor(v / 32) * 32 + 16,
                  );
                  const key = rgb.join(', ');
                  bins.set(key, (bins.get(key) ?? 0) + 1);
                }
                const dominant = [...bins].sort((a, b) => b[1] - a[1])[0];
                if (dominant) setColor('rgb(' + dominant[0] + ')');
              } catch {
                /* Keep the neutral fallback. */
              }
            }}
          />
        )}
      </span>
      <span className="min-w-0 space-y-1">
        <span className="block text-xs font-medium text-white/70">{provider}</span>
        <span className="block break-words text-base font-semibold">
          {title || metadata?.title || 'Abrir mídia'}
        </span>
        {(subtitle || listening) && (
          <span className="block break-words text-sm text-white/90">
            {subtitle || [listening?.artist, listening?.album].filter(Boolean).join(' · ')}
          </span>
        )}
        <span className="block text-xs text-white/80">Abrir no {provider} ↗</span>
      </span>
    </a>
  );
}
