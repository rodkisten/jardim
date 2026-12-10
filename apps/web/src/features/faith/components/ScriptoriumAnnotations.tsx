import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Input } from '@rodkisten/girassol/react';
import { Bookmark, Highlighter, NotebookPen, Trash2 } from 'lucide-react';

type Annotation = { id: string; unit_id: number; kind: string; color: string | null; note: string | null };
type Draft = { unitId: number; kind: 'bookmark' | 'highlight' | 'note'; color?: string; note?: string };
const endpoint = '/faith/scriptorium/annotations';
export function useScriptoriumAnnotations(edition: string) {
  const client = useQueryClient();
  const key = ['scriptorium', 'annotations', edition];
  const query = useQuery({
    queryKey: key,
    queryFn: async ({ signal }): Promise<Annotation[]> => {
      const response = await fetch(endpoint + '?' + new URLSearchParams({ edition }), { signal });
      if (!response.ok) throw Error('Anotações indisponíveis');
      return (await response.json()).items;
    },
  });
  const mutation = useMutation({
    mutationFn: async (value: Draft | string) => {
      const response = await fetch(typeof value === 'string' ? endpoint + '?' + new URLSearchParams({ id: value }) : endpoint,
        typeof value === 'string' ? { method: 'DELETE' } : {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value),
        });
      if (!response.ok) throw Error('Não foi possível salvar');
    },
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
  });
  return { query, mutation };
}
const tones: Record<string, string> = {
  yellow: 'bg-amber-400/15', green: 'bg-emerald-400/15', blue: 'bg-blue-400/15',
  pink: 'bg-pink-400/15', purple: 'bg-violet-400/15',
};
export function AnnotatedUnit({ unit, state }: {
  unit: { id: number; reference: string; body: string };
  state: ReturnType<typeof useScriptoriumAnnotations>;
}) {
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState('');
  const entries = (state.query.data ?? []).filter(item => item.unit_id === unit.id);
  const bookmark = entries.find(item => item.kind === 'bookmark');
  const highlight = entries.find(item => item.kind === 'highlight');
  const disabled = state.mutation.isPending || !state.query.isSuccess;
  return <article className="space-y-2">
    <div className="flex items-center justify-between gap-2">
      <h3 className="text-xs font-semibold text-muted-foreground">{unit.reference}</h3>
      <div className="flex gap-1">
        <Button variant="ghost" disabled={disabled} aria-label="Marcador" aria-pressed={Boolean(bookmark)}
          onClick={() => state.mutation.mutate(bookmark?.id ?? { unitId: unit.id, kind: 'bookmark' })}>
          <Bookmark className="size-4" fill={bookmark ? 'currentColor' : 'none'} />
        </Button>
        <Button variant="ghost" disabled={disabled} aria-label="Destacar unidade" aria-pressed={Boolean(highlight)}
          onClick={() => state.mutation.mutate(highlight?.id ?? { unitId: unit.id, kind: 'highlight', color: 'purple' })}>
          <Highlighter className="size-4" />
        </Button>
        <Button variant="ghost" aria-label="Adicionar nota" onClick={() => setEditing(!editing)}><NotebookPen className="size-4" /></Button>
      </div>
    </div>
    <p className={'whitespace-pre-wrap break-words rounded-lg font-serif text-lg leading-relaxed ' + (highlight ? tones[highlight.color ?? 'purple'] ?? '' : '')}>{unit.body}</p>
    {entries.filter(item => item.kind === 'note').map(item => <div key={item.id} className="flex items-start gap-2 rounded-lg bg-muted p-3">
      <p className="min-w-0 flex-1 whitespace-pre-wrap break-words text-sm">{item.note}</p>
      <Button variant="ghost" disabled={disabled} aria-label="Excluir nota" onClick={() => state.mutation.mutate(item.id)}><Trash2 className="size-4" /></Button>
    </div>)}
    {editing && <form className="space-y-2" onSubmit={event => {
      event.preventDefault();
      if (note.trim()) state.mutation.mutate({ unitId: unit.id, kind: 'note', note: note.trim() }, {
        onSuccess: () => { setNote(''); setEditing(false); },
      });
    }}>
      <Input aria-label="Nota pessoal" value={note} onChange={event => setNote(event.target.value)} />
      <Button type="submit" disabled={disabled || !note.trim()}>Salvar nota</Button>
    </form>}
  </article>;
}
