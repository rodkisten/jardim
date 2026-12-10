import './ui/surface-shapes.css';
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
  const [backdropFailed, setBackdropFailed] = useState(false);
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
      className="relative isolate flex min-w-0 items-center gap-4 overflow-hidden jardim-squircle p-4 text-white focus-visible:outline focus-visible:outline-primary"
      style={{ backgroundColor: 'var(--card)' }}
    >
      {metadata?.imageAsset && !backdropFailed && (
        <img
          src={metadata.imageAsset + '?preset=blur'}
          onError={() => setBackdropFailed(true)}
          alt=""
          loading="lazy"
          decoding="async"
          className="pointer-events-none absolute inset-0 -z-10 size-full scale-125 object-cover opacity-35"
        />
      )}
      <span className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-r from-black/75 to-black/50" />
      <span style={{ borderRadius: 12 }} className="relative grid size-20 shrink-0 place-items-center overflow-hidden jardim-squircle bg-black/30 shadow-lg">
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
