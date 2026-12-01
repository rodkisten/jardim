import { useEffect, useState } from 'react';
import { Music2 } from 'lucide-react';
import { loadLink } from '../utils/link-cache';
export function SpotifyTimelineRow({ href, title }: { href: string; title?: string }) {
  const [metadata, setMetadata] = useState<{ title: string; image?: Blob }>();
  const [image, setImage] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    void loadLink(href, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setMetadata(value);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [href]);
  useEffect(() => {
    setImage('');
    if (!metadata?.image) return;
    const url = URL.createObjectURL(metadata.image);
    setImage(url);
    return () => URL.revokeObjectURL(url);
  }, [metadata]);
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="flex min-w-0 items-center gap-2 rounded-md px-1 py-1 text-sm hover:bg-muted focus-visible:outline focus-visible:outline-primary"
    >
      <span className="relative grid size-8 shrink-0 place-items-center overflow-hidden rounded bg-muted">
        <Music2 aria-hidden="true" className="size-4 text-muted-foreground" />
        {image && (
          <img
            src={image}
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute inset-0 size-full object-cover"
            onError={() => setImage('')}
          />
        )}
      </span>
      <span className="min-w-0 truncate">{metadata?.title || title || 'Abrir no Spotify'}</span>
    </a>
  );
}
