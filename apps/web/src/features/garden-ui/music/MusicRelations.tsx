import { Frame, format } from '../widget-shared';
import type { MusicBlockOf } from './schema';

export function MusicRelations({ block }: { block: MusicBlockOf<'music-relations'> }) {
  return (
    <Frame title={block.title}>
      <div className="space-y-2">{block.relations.map(r => <div key={r.id} className="rounded-lg border p-2"><strong>{r.label}</strong><p className="text-xs text-muted-foreground">{r.kind === 'direct' ? 'Direta' : 'Inferida'} · {r.reason}{r.confidence !== undefined && ' · '+format(r.confidence*100)+'%'}</p></div>)}</div>
    </Frame>
  );
}
