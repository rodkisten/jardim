import './ui/surface-shapes.css';
import './timeline-presence.css';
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
  const { ref, ready } = useNearViewport<HTMLAnchorElement>('640px');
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
  const [backdropFailed, setBackdropFailed] = useState(false);
  const [backdropReady, setBackdropReady] = useState(false);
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
    setBackdropFailed(false);
    setBackdropReady(false);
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
      data-artwork-ready={ready}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="jardim-artwork-entry relative isolate flex min-w-0 items-center gap-4 overflow-hidden jardim-squircle [--squircle-radius:22px] p-4 text-white focus-visible:outline focus-visible:outline-primary"
      style={{ backgroundColor: '#252525' }}
    >
      {metadata?.imageAsset && !backdropFailed && (
        <img
          src={metadata.imageAsset + '?preset=ambient'}
          onLoad={() => setBackdropReady(true)}
          onError={() => setBackdropFailed(true)}
          alt=""
          loading="eager"
          decoding="async"
          data-loaded={backdropReady}
          className="jardim-artwork-ambient pointer-events-none absolute inset-0 -z-10 size-full object-cover"
        />
      )}
      <span className="pointer-events-none absolute inset-0 -z-10 bg-black/25" />
      <span className="relative grid size-20 shrink-0 place-items-center overflow-hidden jardim-squircle [--squircle-radius:12px] bg-black/30 shadow-lg">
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
