import { useState } from "react";
import { Button, Input } from "@rodkisten/girassol/react";
import { Copy, Share2, X, Bookmark, Highlighter, BookOpen } from "lucide-react";
import { useScriptoriumAnnotations } from "./ScriptoriumAnnotations";
import { bibleDisplayText } from "./bible-display-text";
import type { BibleSpan } from "./BibleVerse";

export function BibleSelection({
  spans,
  label,
  clear,
  edition,
}: {
  spans: BibleSpan[];
  label: string;
  clear: () => void;
  edition: string;
}) {
  const state = useScriptoriumAnnotations(edition);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [color, setColor] = useState("purple");
  const [feedback, setFeedback] = useState("");
  const passage =
    label +
    "\n" +
    spans
      .map(
        (s, i) =>
          (s.sequence === 0 ? (i ? "\n" : "") + s.verse + s.part + " " : " ") +
          bibleDisplayText(s),
      )
      .join("");
  async function save(kind: "bookmark" | "highlight" | "note") {
    setBusy(true);
    let saved = 0;
    try {
      for (const s of spans) {
        if (
          (state.query.data ?? []).some(
            (a) =>
              a.kind === kind &&
              (kind !== "note" || a.note === note.trim()) &&
              a.unit_id === s.unit_id &&
              a.start_offset === s.start_offset &&
              a.end_offset === s.end_offset,
          )
        )
          continue;
        await state.mutation.mutateAsync({
          unitId: s.unit_id,
          start: s.start_offset,
          end: s.end_offset,
          kind,
          ...(kind === "highlight"
            ? { color }
            : kind === "note"
              ? { note: note.trim() }
              : {}),
        });
        saved++;
      }
      setFeedback(saved ? "Passagem salva" : "Passagem já salva");
      if (kind === "note") setNote("");
    } catch {
      setFeedback(
        "Salvamento parcial: " + saved + " trechos novos. Tente novamente.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function copyGarden() {
    const [, , , book, chapter, verses] = window.location.pathname.split("/");
    if (!book || !chapter) return;
    const block = {
      type: "bible-reference",
      version: 1,
      id: crypto.randomUUID(),
      book,
      chapter: Number(chapter),
      verses,
      edition,
      title: label,
    };
    try {
      await navigator.clipboard.writeText(
        "\x60\x60\x60garden\n" +
          JSON.stringify(block, null, 2) +
          "\n\x60\x60\x60",
      );
      setFeedback("Componente Garden copiado. Cole na sua nota.");
    } catch {
      setFeedback("Não foi possível copiar o componente");
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(passage);
      setFeedback("Copiado");
    } catch {
      setFeedback("Não foi possível copiar");
    }
  }
  async function share() {
    if (!navigator.share) {
      await copy();
      return;
    }
    try {
      await navigator.share({
        title: label,
        text: passage,
        url: window.location.href,
      });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        setFeedback("Não foi possível compartilhar");
    }
  }
  return (
    <div className="sticky top-14 z-10 space-y-1 rounded-lg border border-border bg-background p-2">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">{label}</span>
        <Button variant="ghost" aria-label="Limpar seleção" onClick={clear}>
          <X className="size-4" />
        </Button>
      </div>
      <div className="flex gap-2">
        <Button
          variant="outline"
          disabled={!spans.length}
          onClick={() => void copy()}
        >
          <Copy className="size-4" /> Copiar
        </Button>
        <Button
          variant="outline"
          disabled={!spans.length}
          onClick={() => void share()}
        >
          <Share2 className="size-4" /> Compartilhar
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          disabled={busy || !state.query.isSuccess || !spans.length}
          onClick={() => void save("bookmark")}
        >
          <Bookmark className="size-4" /> Salvar
        </Button>
        <Button
          variant="outline"
          disabled={busy || !state.query.isSuccess || !spans.length}
          onClick={() => void save("highlight")}
        >
          <Highlighter className="size-4" /> Destacar
        </Button>
      </div>
      <div className="flex gap-2">
        {Object.entries({
          yellow: "#eab308",
          green: "#22c55e",
          blue: "#3b82f6",
          pink: "#ec4899",
          purple: "#a855f7",
        }).map(([name, tone]) => (
          <button
            key={name}
            type="button"
            aria-label={"Cor " + name}
            aria-pressed={color === name}
            disabled={busy}
            onClick={() => setColor(name)}
            className="size-6 rounded-full aria-pressed:ring-2 ring-foreground ring-offset-2 ring-offset-background"
            style={{ backgroundColor: tone }}
          />
        ))}
      </div>
      <Button
        variant="outline"
        disabled={!spans.length}
        onClick={() => void copyGarden()}
      >
        <BookOpen className="size-4" /> Copiar componente Garden
      </Button>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (note.trim() && !busy) void save("note");
        }}
      >
        <Input
          aria-label="Nota da passagem"
          placeholder="Anotar passagem"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          disabled={busy}
        />
        <Button
          type="submit"
          disabled={
            busy || !state.query.isSuccess || !spans.length || !note.trim()
          }
        >
          Anotar
        </Button>
      </form>
      <p className="text-xs text-muted-foreground">
        Somente trechos indexados · confira o original.
      </p>
      {feedback && (
        <p role="status" className="text-xs">
          {feedback}
        </p>
      )}
    </div>
  );
}
