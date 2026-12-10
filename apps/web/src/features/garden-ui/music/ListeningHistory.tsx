import { Frame, format } from '../widget-shared';
import type { MusicBlockOf } from './schema';

export function ListeningHistory({ block }: { block: MusicBlockOf<'listening-history'> }) {
  return (
    <Frame title={block.title}>
      <div className="space-y-2">{block.points.map((p,i) => <div key={i}><div className="flex justify-between text-xs"><span>{p.label}</span><span>{format(p.value)}</span></div><div className="h-2 rounded bg-muted"><div className="h-full rounded bg-primary" style={{width: Math.max(0, p.value) / Math.max(1,...block.points.map(x => x.value)) * 100 + '%'}} /></div></div>)}</div>
    </Frame>
  );
}
