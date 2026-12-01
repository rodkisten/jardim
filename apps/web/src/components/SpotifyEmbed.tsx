import { embedUrl, culturalLink } from '../utils/cultural-link';
export function SpotifyEmbed({ value }: { value: string }) {
  const link = culturalLink(value);
  const src = embedUrl(value);
  if (link?.provider !== 'Spotify' || !src) return null;
  return (
    <div className="min-w-0 overflow-hidden rounded-xl">
      <iframe
        title="Player Spotify"
        src={src}
        className="block w-full rounded-xl border-0"
        height={link.kind === 'track' ? 152 : 352}
        allow="encrypted-media; fullscreen; picture-in-picture"
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
      />
      <a
        href={link.href}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-1 block text-xs text-muted-foreground underline"
      >
        Abrir no Spotify
      </a>
    </div>
  );
}
