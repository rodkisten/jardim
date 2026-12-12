import { useRef, useState } from 'react';
import { AnnotationSelectionMenu, annotationTones as tones } from './AnnotationSelectionMenu';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Input } from '@rodkisten/girassol/react';
import { Bookmark, Highlighter, NotebookPen, Trash2 } from 'lucide-react';

type Annotation = {
  id: string;
  unit_id: number;
  ordinal?: number;
  reference?: string;
  body?: string;
  kind: string;
  color: string | null;
  note: string | null;
  start_offset: number | null;
  end_offset: number | null;
};
type Draft = {
  unitId: number;
  kind: 'bookmark' | 'highlight' | 'note';
  color?: string;
  note?: string;
  start?: number;
  end?: number;
};
const endpoint = '/faith/scriptorium/annotations';
export function useScriptoriumAnnotations(edition: string) {
  const client = useQueryClient();
  const key = ['scriptorium', 'annotations', edition];
  const query = useQuery({
    queryKey: key,
    enabled: Boolean(edition),
    queryFn: async ({ signal }): Promise<Annotation[]> => {
      const response = await fetch(endpoint + '?' + new URLSearchParams({ edition }), { signal });
      if (!response.ok) throw Error('Anotações indisponíveis');
      return ((await response.json()) as { items: Annotation[] }).items;
    },
  });
  const mutation = useMutation({
    mutationFn: async (value: Draft | string) => {
      const response = await fetch(
        typeof value === 'string' ? endpoint + '?' + new URLSearchParams({ id: value }) : endpoint,
        typeof value === 'string'
          ? { method: 'DELETE' }
          : {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(value),
            },
      );
      if (!response.ok) throw Error('Não foi possível salvar');
    },
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
  });
  return { query, mutation };
}
export function AnnotatedUnit({
  unit,
  state,
  immersive = false,
}: {
  unit: { id: number; reference: string; body: string };
  immersive?: boolean;
  state: ReturnType<typeof useScriptoriumAnnotations>;
}) {
  const paragraph = useRef<HTMLParagraphElement>(null);
  const [color, setColor] = useState('purple');
  const [toolsOpen, setToolsOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState('');
  const [selected, setSelected] = useState<{ start: number; end: number } | null>(null);
  const entries = (state.query.data ?? []).filter((item) => item.unit_id === unit.id);
  const bookmark = entries.find((item) => item.kind === 'bookmark' && item.start_offset === null && item.end_offset === null);
  const highlights = entries.filter((item) => item.kind === 'highlight');
  function captureSelection() {
    const selection = window.getSelection();
    const element = paragraph.current;
    if (!selection || !element || !selection.rangeCount || selection.isCollapsed) return;
    const range = selection.getRangeAt(0);
    if (!element.contains(range.startContainer) || !element.contains(range.endContainer)) return;
    const prefix = range.cloneRange();
    prefix.selectNodeContents(element);
    prefix.setEnd(range.startContainer, range.startOffset);
    const start = prefix.toString().length;
    const end = start + range.toString().length;
    if (end > start && end <= unit.body.length) {
      setSelected({ start, end });
      setToolsOpen(true);
    }
  }
  function mark() {
    if (!selected) return;
    state.mutation.mutate({ unitId: unit.id, kind: 'highlight', color, ...selected }, {
      onSuccess: () => setSelected(null),
    });
  }
  const boundaries = [
    ...new Set([
      0,
      unit.body.length,
      ...highlights.flatMap((item) => [
        item.start_offset ?? 0,
        item.end_offset ?? unit.body.length,
      ]),
    ]),
  ]
    .filter((value) => value >= 0 && value <= unit.body.length)
    .sort((a, b) => a - b);
  const disabled = state.mutation.isPending || !state.query.isSuccess;
  return (
    <article className="space-y-1">
      {!immersive && <div className="flex items-center justify-between gap-2">
        <h3 className="text-[11px] font-medium text-muted-foreground">{unit.reference}{bookmark ? " · Marcado" : ""}</h3>
        <div className="flex items-center gap-1">
          <Button variant="ghost" aria-label="Ferramentas de anotação" aria-expanded={toolsOpen} onClick={() => setToolsOpen(!toolsOpen)}><Highlighter className="size-4" /></Button>
          {toolsOpen && <>
          <Button
            variant="ghost"
            disabled={disabled}
            aria-label="Marcador"
            aria-pressed={Boolean(bookmark)}
            onClick={() =>
              state.mutation.mutate(bookmark?.id ?? { unitId: unit.id, kind: 'bookmark' })
            }
          >
            <Bookmark className="size-4" fill={bookmark ? 'currentColor' : 'none'} />
          </Button>
          <Button
            variant="ghost"
            disabled={disabled || !selected}
            aria-label="Destacar trecho selecionado"
            aria-pressed={highlights.length > 0}
            onPointerDown={(event) => event.preventDefault()}
            onClick={mark}
          >
            <Highlighter className="size-4" />
          </Button>
          <Button variant="ghost" aria-label="Adicionar nota" onClick={() => setEditing(!editing)}>
            <NotebookPen className="size-4" />
          </Button>
          </>}
        </div>
      </div>}
      <p
        ref={paragraph}
        onPointerUp={captureSelection}
        onKeyUp={captureSelection}
        onTouchEnd={captureSelection}
        className="whitespace-pre-wrap break-words font-serif text-[length:inherit] leading-[1.8]"
      >
        {boundaries.slice(0, -1).map((start, index) => {
          const end = boundaries[index + 1]!;
          const active = highlights.find(
            (item) =>
              (item.start_offset ?? 0) <= start && (item.end_offset ?? unit.body.length) >= end,
          );
          return (
            <span key={start} className={active ? tones[active.color ?? 'purple'] : undefined}>
              {unit.body.slice(start, end)}
            </span>
          );
        })}
      </p>
      {!immersive && selected && !editing && (
        <AnnotationSelectionMenu
          quote={unit.body.slice(selected.start, selected.end)}
          color={color}
          disabled={disabled}
          onColor={setColor}
          onHighlight={mark}
          onNote={() => setEditing(true)}
          onCancel={() => setSelected(null)}
        />
      )}
      {!immersive && toolsOpen && <div className="flex flex-wrap items-center gap-2">
        {Object.keys(tones).map((tone) => (
          <button
            key={tone}
            type="button"
            aria-label={'Cor: ' + tone}
            aria-pressed={color === tone}
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => setColor(tone)}
            className={
              'size-6 rounded-full border aria-pressed:ring-2 ring-foreground ' + tones[tone]
            }
          />
        ))}
        {highlights.map((item) => (
          <Button
            key={item.id}
            variant="ghost"
            disabled={disabled}
            aria-label="Remover destaque"
            onClick={() => state.mutation.mutate(item.id)}
          >
            <Trash2 className="size-3" />
          </Button>
        ))}
      </div>}
      {entries
        .filter((item) => item.kind === 'note')
        .map((item) => (
          <div key={item.id} className="flex items-start gap-2 rounded-lg bg-muted p-3">
            <div className="min-w-0 flex-1 space-y-1">
              {item.start_offset !== null && item.end_offset !== null && (
                <blockquote className="border-l-2 border-border pl-2 text-xs text-muted-foreground">
                  {unit.body.slice(item.start_offset, item.end_offset)}
                </blockquote>
              )}
              <p className="whitespace-pre-wrap break-words text-sm">{item.note}</p>
            </div>
            <Button
              variant="ghost"
              disabled={disabled}
              aria-label="Excluir nota"
              onClick={() => state.mutation.mutate(item.id)}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        ))}
      {!immersive && editing && (
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (note.trim())
              state.mutation.mutate(
                { unitId: unit.id, kind: 'note', note: note.trim(), ...(selected ?? {}) },
                {
                  onSuccess: () => {
                    setNote('');
                    setSelected(null);
                    setEditing(false);
                  },
                },
              );
          }}
        >
          <Input
            aria-label="Nota pessoal"
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
          <Button type="submit" disabled={disabled || !note.trim()}>
            Salvar nota
          </Button>
        </form>
      )}
    </article>
  );
}
