import { memo, useCallback, useMemo, useRef, useState } from "react";
import { Button, Input } from "@rodkisten/girassol/react";
import {
  ArrowUp,
  ArrowDown,
  Plus,
  Trash2,
  MoreHorizontal,
  Type,
} from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { DiaryEditor } from "../features/diary/components/DiaryEditor";
import { moveNote, newNote, type Note } from "../utils/notes";
import type { RichDocument } from "@rodkisten/jardim-contracts";

type NoteAction = (id: string, patch: Partial<Omit<Note, "id">>) => void;

const NoteEditor = memo(function NoteEditor({
  note,
  index,
  count,
  update,
  move,
  remove,
  onFiles,
}: {
  note: Note;
  index: number;
  count: number;
  update: NoteAction;
  move: (id: string, delta: number) => void;
  remove: (id: string) => void;
  onFiles?: (files: File[], noteId: string) => void;
}) {
  const [showTitle, setShowTitle] = useState(Boolean(note.title));
  const draft = useMemo(
    () => ({
      title: note.title,
      body: note.body,
      document: note.document,
      tags: "",
    }),
    [note.title, note.body, note.document],
  );
  const onDocumentChange = useCallback(
    (body: string, document: RichDocument | null) =>
      update(note.id, { body, document }),
    [note.id, update],
  );
  return (
    <article className="min-w-0 max-w-full space-y-2 border-b border-border/40 pb-4">
      <div className="flex items-center gap-1">
        <span className="flex-1 text-xs text-muted-foreground">
          {count > 1 ? `Nota ${index + 1} de ${count}` : "Conteúdo"}
        </span>
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label="Opções da nota"
            >
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={6}
              className="z-50 min-w-44 rounded-xl border border-border bg-card p-1 shadow-xl"
            >
              <DropdownMenu.Item
                onSelect={() => setShowTitle(true)}
                className="flex cursor-pointer gap-2 rounded-md px-3 py-2 text-sm outline-none focus:bg-muted"
              >
                <Type className="size-4" /> Editar título da nota
              </DropdownMenu.Item>
              <DropdownMenu.Item
                disabled={index === 0}
                onSelect={() => move(note.id, -1)}
                className="flex cursor-pointer gap-2 rounded-md px-3 py-2 text-sm outline-none focus:bg-muted"
              >
                <ArrowUp className="size-4" /> Mover acima
              </DropdownMenu.Item>
              <DropdownMenu.Item
                disabled={index === count - 1}
                onSelect={() => move(note.id, 1)}
                className="flex cursor-pointer gap-2 rounded-md px-3 py-2 text-sm outline-none focus:bg-muted"
              >
                <ArrowDown className="size-4" /> Mover abaixo
              </DropdownMenu.Item>
              <DropdownMenu.Separator className="my-1 h-px bg-border" />
              <DropdownMenu.Item
                disabled={count === 1}
                onSelect={() => remove(note.id)}
                className="flex cursor-pointer gap-2 rounded-md px-3 py-2 text-sm text-destructive outline-none focus:bg-muted"
              >
                <Trash2 className="size-4" /> Excluir nota
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
      {(showTitle || note.title) && (
        <Input
          className="border-0 bg-transparent px-1 font-serif text-lg shadow-none"
          placeholder="Título da nota (opcional)"
          maxLength={160}
          value={note.title}
          onChange={(event) => update(note.id, { title: event.target.value })}
        />
      )}
      <DiaryEditor
        draft={draft}
        onChange={onDocumentChange}
        noteId={note.id}
        onFiles={onFiles ? (files) => onFiles(files, note.id) : undefined}
      />
    </article>
  );
});

export const PublicationNotes = memo(function PublicationNotes({
  notes,
  onChange,
  onFiles,
}: {
  notes: Note[];
  onChange: (notes: Note[]) => void;
  onFiles?: (files: File[], noteId: string) => void;
}) {
  const latest = useRef(notes);
  latest.current = notes;
  const publish = useCallback(
    (next: Note[]) => {
      latest.current = next;
      onChange(next);
    },
    [onChange],
  );
  const update = useCallback<NoteAction>(
    (id, patch) => {
      publish(
        latest.current.map((note) =>
          note.id === id ? { ...note, ...patch } : note,
        ),
      );
    },
    [publish],
  );
  const move = useCallback(
    (id: string, delta: number) => {
      publish(moveNote(latest.current, id, delta));
    },
    [publish],
  );
  const remove = useCallback(
    (id: string) => {
      if (latest.current.length > 1 && confirm("Excluir esta nota?"))
        publish(latest.current.filter((note) => note.id !== id));
    },
    [publish],
  );
  return (
    <section className="min-w-0 max-w-full space-y-4">
      {notes.map((note, index) => (
        <NoteEditor
          key={note.id}
          note={note}
          index={index}
          count={notes.length}
          update={update}
          move={move}
          remove={remove}
          onFiles={onFiles}
        />
      ))}
      <Button
        type="button"
        variant="ghost"
        className="w-full text-muted-foreground"
        disabled={notes.length >= 12}
        onClick={() => {
          if (latest.current.length < 12)
            publish([...latest.current, newNote()]);
        }}
      >
        <Plus className="size-4" /> Adicionar nota
      </Button>
    </section>
  );
});
