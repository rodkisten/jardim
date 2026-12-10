import { Frame, format } from '../widget-shared';
import type { MusicBlockOf } from './schema';

export function MusicTrackCard({ block }: { block: MusicBlockOf<'music-track-card'> }) {
  return (
    <Frame title={block.title}>
      <div className="flex items-center gap-3">{block.track.artwork && <img className="size-16 rounded-lg object-cover" src={block.track.artwork} alt="" loading="lazy" />}<div className="min-w-0"><strong>{block.track.title}</strong><p className="text-muted-foreground">{block.track.artist} · {block.track.album}</p>{block.plays !== undefined && <p>{format(block.plays)} reproduções</p>}{block.track.spotifyUrl && <a href={block.track.spotifyUrl} target="_blank" rel="noreferrer">Spotify</a>}</div></div>
    </Frame>
  );
}
