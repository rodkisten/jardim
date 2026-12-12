import { useState } from "react";
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "../../../components/ui/sheet";
import { Button, Input } from "@rodkisten/girassol/react";
import {
  Bookmark,
  Highlighter,
  NotebookPen,
  MoreHorizontal,
} from "lucide-react";
import { useScriptoriumAnnotations } from "./ScriptoriumAnnotations";

import { BibleHighlightedText } from "./BibleHighlightedText";

export type BibleSpan = {
  id: number;
  verse: number;
  part: string;
  status: string;
  sequence: number;
  source_page: number;
  unit_id: number;
  start_offset: number;
  end_offset: number;
  text: string;
};

export function BibleVerse({
  span,
  edition,
  selected,
  select,
  state,
  continuous = false,
}: {
  span: BibleSpan;
  edition: string;
  selected: boolean;
  select: () => void;
  continuous?: boolean;
  state: ReturnType<typeof useScriptoriumAnnotations>;
}) {
  const [note, setNote] = useState("");
  const entries = (state.query.data ?? []).filter(
    (a) =>
      a.unit_id === span.unit_id &&
      a.start_offset === span.start_offset &&
      a.end_offset === span.end_offset,
  );
  const range = {
    unitId: span.unit_id,
    start: span.start_offset,
    end: span.end_offset,
  };
  const bookmark = entries.find((a) => a.kind === "bookmark");
  const highlight = (state.query.data ?? []).find(
    (a) =>
      a.kind === "highlight" &&
      a.unit_id === span.unit_id &&
      (a.start_offset ?? 0) <= span.start_offset &&
      (a.end_offset ?? Infinity) >= span.end_offset,
  );
  const disabled = state.mutation.isPending || !state.query.isSuccess;
  if (continuous)
    return (
      <span
        data-verse={span.verse}
        className={
          "scroll-mt-24 box-decoration-clone rounded-sm " +
          (selected ? "bg-violet-400/35 " : "")
        }
      >
        {span.sequence === 0 && (
          <button
            type="button"
            onClick={select}
            aria-label={"Selecionar versículo " + span.verse}
            className="mr-1 align-super text-[0.65em] font-medium tabular-nums opacity-70"
          >
            {span.verse + span.part}
          </button>
        )}
        <BibleHighlightedText span={span} state={state} />{" "}
      </span>
    );
  return (
    <article
      data-verse={span.verse}
      className={
        "scroll-mt-24 rounded-md px-1 py-2 " +
        (selected ? "bg-muted" : "bg-transparent")
      }
    >
      <div className="flex items-start gap-2">
        <button
          type="button"
          className="mt-1 min-w-5 text-xs tabular-nums text-muted-foreground"
          onClick={select}
          aria-label={"Selecionar versículo " + span.verse}
        >
          {span.sequence === 0 ? span.verse + span.part : "↳"}
        </button>
        <p className={"min-w-0 flex-1 break-words [font:inherit] "}>
          <BibleHighlightedText span={span} state={state} />
        </p>
        <Sheet>
          <SheetTrigger asChild>
            <Button
              variant="ghost"
              className="shrink-0 !p-1 opacity-60"
              aria-label="Ações da passagem"
            >
              <MoreHorizontal className="size-4" />
            </Button>
          </SheetTrigger>
          <SheetContent
            side="bottom"
            className="max-h-[85dvh] overflow-y-auto rounded-t-xl p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
          >
            <SheetHeader className="p-0">
              <SheetTitle>
                Versículo {span.verse}
                {span.part}
              </SheetTitle>
              <SheetDescription>
                {span.status === "verified"
                  ? "Referência verificada"
                  : "Referência candidata"}{" "}
                · página {span.source_page}
              </SheetDescription>
            </SheetHeader>
            <Button
              variant="ghost"
              disabled={disabled}
              aria-pressed={!!bookmark}
              onClick={() =>
                state.mutation.mutate(
                  bookmark?.id ?? { ...range, kind: "bookmark" },
                )
              }
            >
              <Bookmark className="size-4" /> Marcador
            </Button>
            <Button
              variant="ghost"
              disabled={disabled}
              aria-pressed={!!highlight}
              onClick={() =>
                state.mutation.mutate(
                  highlight?.id ?? {
                    ...range,
                    kind: "highlight",
                    color: "purple",
                  },
                )
              }
            >
              <Highlighter className="size-4" /> Destaque
            </Button>
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (note.trim())
                  state.mutation.mutate(
                    { ...range, kind: "note", note: note.trim() },
                    { onSuccess: () => setNote("") },
                  );
              }}
            >
              <Input
                aria-label="Nota pessoal"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Sua anotação"
              />
              <Button type="submit" disabled={disabled || !note.trim()}>
                <NotebookPen className="size-4" /> Salvar nota
              </Button>
            </form>
            {entries
              .filter((a) => a.kind === "note")
              .map((a) => (
                <div key={a.id} className="rounded-md bg-muted p-2 text-sm">
                  <p>{a.note}</p>
                  <Button
                    variant="ghost"
                    disabled={disabled}
                    onClick={() => state.mutation.mutate(a.id)}
                  >
                    Excluir
                  </Button>
                </div>
              ))}
            {state.mutation.isError && (
              <p role="alert" className="text-sm">
                Não foi possível salvar.
              </p>
            )}
            <a
              className="block text-sm underline"
              href={
                "/faith/scriptorium/original?" +
                new URLSearchParams({ edition }) +
                "#page=" +
                span.source_page
              }
              target="_blank"
              rel="noreferrer"
            >
              Conferir página {span.source_page}
            </a>
          </SheetContent>
        </Sheet>
      </div>
    </article>
  );
}
