import { Frame, format } from '../widget-shared';
import type { MusicBlockOf } from './schema';

export function MusicDNA({ block }: { block: MusicBlockOf<'music-dna'> }) {
  return (
    <Frame title={block.title}>
      <div className="space-y-3"><p>{block.bpm ?? '—'} BPM · {block.key ?? 'Tonalidade desconhecida'}</p>{block.features.map(f => <div key={f.id}><div className="flex justify-between text-xs"><span>{f.label}</span><span>{f.value === null ? 'Sem dados' : format(f.value * 100) + '%'}</span></div>{f.value !== null && <progress className="w-full accent-primary" max={1} value={f.value} aria-label={f.label} />}{f.provider && <p className="text-xs text-muted-foreground">{f.provider}</p>}</div>)}</div>
    </Frame>
  );
}
