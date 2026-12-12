import { useState } from 'react';
import { Button } from '@rodkisten/girassol/react';
import type { useScriptoriumAnnotations } from './ScriptoriumAnnotations';

type Props = {
  items: NonNullable<ReturnType<typeof useScriptoriumAnnotations>['query']['data']>;
  units: { id: number; reference: string; body: string }[];
  onNavigate: (id: number) => void;
};

const filters = [
  ['all', 'Todas'], ['highlight', 'Destaques'], ['note', 'Notas'], ['bookmark', 'Marcadores'],
] as const;

export function ScriptoriumAnnotationPanel({ items, units, onNavigate }: Props) {
  const [filter, setFilter] = useState<string>('all');
  const byId = new Map(units.map(unit => [unit.id, unit]));
  const visible = items.filter(item => filter === 'all' || item.kind === filter);
  return (
    <section aria-label="Anotações da obra" className="space-y-3 rounded-xl border border-border p-3">
      <h3 className="text-sm font-medium">Minhas anotações · {items.length}</h3>
      <div className="flex flex-wrap gap-1">
        {filters.map(([value, label]) => (
          <Button key={value} variant={filter === value ? 'default' : 'ghost'} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</Button>
        ))}
      </div>
      {!visible.length && <p className="text-sm text-muted-foreground">Nenhuma anotação neste filtro.</p>}
      <div className="max-h-80 space-y-2 overflow-y-auto">
        {visible.map(item => {
          const unit = byId.get(item.unit_id);
          const quote = unit?.body.slice(item.start_offset ?? 0, item.end_offset ?? unit.body.length);
          return (
            <article key={item.id} className="space-y-1 rounded-lg bg-muted p-3">
              <p className="text-xs text-muted-foreground">{unit?.reference ?? 'Trecho ainda não carregado'}</p>
              {quote && <p className="line-clamp-3 text-sm">{quote}</p>}
              {item.note && <p className="whitespace-pre-wrap text-sm">{item.note}</p>}
              <Button variant="ghost" disabled={!unit} onClick={() => onNavigate(item.unit_id)}>Ir ao trecho</Button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
