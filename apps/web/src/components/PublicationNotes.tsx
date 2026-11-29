import { memo, useCallback, useMemo, useRef } from 'react';
import { Button, Input } from '@rodkisten/girassol/react';
import { ArrowUp, ArrowDown, Plus, Trash2 } from 'lucide-react';
import { DiaryEditor } from './DiaryEditor';
import { moveNote, newNote, type Note } from '../utils/notes';
import type { RichDocument } from '@rodkisten/jardim-contracts';

type NoteAction = (id: string, patch: Partial<Omit<Note, 'id'>>) => void;

const NoteEditor = memo(function NoteEditor({
  note,
  index,
  count,
  update,
  move,
  remove,
}: {
  note: Note;
  index: number;
  count: number;
  update: NoteAction;
  move: (id: string, delta: number) => void;
  remove: (id: string) => void;
}) {
  const draft = useMemo(
    () => ({ title: note.title, body: note.body, document: note.document, tags: '' }),
    [note.title, note.body, note.document],
  );
  const onDocumentChange = useCallback(
    (body: string, document: RichDocument) => update(note.id, { body, document }),
    [note.id, update],
  );
  return (
    <article className="min-w-0 max-w-full space-y-2 rounded-xl border border-border p-3">
      <div className="flex items-center gap-1">
        <span className="flex-1 text-xs text-muted-foreground">
          Nota {index + 1} de {count}
        </span>
        <Button type="button" size="icon" variant="ghost" disabled={index === 0}
          aria-label="Mover nota para cima" onClick={() => move(note.id, -1)}>
          <ArrowUp className="size-4" />
        </Button>
        <Button type="button" size="icon" variant="ghost" disabled={index === count - 1}
          aria-label="Mover nota para baixo" onClick={() => move(note.id, 1)}>
          <ArrowDown className="size-4" />
        </Button>
        <Button type="button" size="icon" variant="ghost" disabled={count === 1}
          aria-label="Excluir nota" onClick={() => remove(note.id)}>
          <Trash2 className="size-4" />
        </Button>
      </div>
      <Input placeholder="Título da nota (opcional)" maxLength={160} value={note.title}
        onChange={(event) => update(note.id, { title: event.target.value })} />
      <DiaryEditor draft={draft} onChange={onDocumentChange} />
    </article>
  );
});

export const PublicationNotes = memo(function PublicationNotes({
  notes,
  onChange,
}: {
  notes: Note[];
  onChange: (notes: Note[]) => void;
}) {
  const latest = useRef(notes);
  latest.current = notes;
  const publish = useCallback((next: Note[]) => {
    latest.current = next;
    onChange(next);
  }, [onChange]);
  const update = useCallback<NoteAction>((id, patch) => {
    publish(latest.current.map((note) => note.id === id ? { ...note, ...patch } : note));
  }, [publish]);
  const move = useCallback((id: string, delta: number) => {
    publish(moveNote(latest.current, id, delta));
  }, [publish]);
  const remove = useCallback((id: string) => {
    if (latest.current.length > 1 && confirm('Excluir esta nota?'))
      publish(latest.current.filter((note) => note.id !== id));
  }, [publish]);
  return (
    <section className="min-w-0 max-w-full space-y-4">
      {notes.map((note, index) => (
        <NoteEditor key={note.id} note={note} index={index} count={notes.length}
          update={update} move={move} remove={remove} />
      ))}
      <Button type="button" variant="outline" className="w-full" disabled={notes.length >= 12}
        onClick={() => {
          if (latest.current.length < 12) publish([...latest.current, newNote()]);
        }}>
        <Plus className="size-4" /> Adicionar nota
      </Button>
    </section>
  );
});
