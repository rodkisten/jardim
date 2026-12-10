import { Frame, format } from '../widget-shared';
import type { MusicBlockOf } from './schema';

export function MusicTopAlbums({ block }: { block: MusicBlockOf<'music-top-albums'> }) {
  return (
    <Frame title={block.title}>
      <ol className="space-y-2">{[...block.albums].sort((a,b)=>b.plays-a.plays).map((a,i) => <li key={a.id} className="flex items-center gap-2"><span className="text-muted-foreground">{i+1}</span>{a.artwork && <img src={a.artwork} alt="" loading="lazy" className="size-10 rounded object-cover"/>}<div className="min-w-0 flex-1"><strong>{a.title}</strong><p className="text-xs text-muted-foreground">{a.artist}</p></div><span>{format(a.plays)}</span></li>)}</ol>
    </Frame>
  );
}
