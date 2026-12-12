import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import {
  AnnotationSelectionMenu,
  type AnnotationTone,
} from "./AnnotationSelectionMenu";
import {
  captureReaderSelection,
  type SelectionSnapshot,
} from "./scriptorium-selection";
import type {
  AnnotationDraft,
  useScriptoriumAnnotations,
} from "./ScriptoriumAnnotations";

type Unit = { id: number; ordinal: number; reference: string; body: string };

export function ScriptoriumSelection({
  reader,
  units,
  state,
}: {
  reader: RefObject<HTMLElement | null>;
  units: Unit[];
  state: ReturnType<typeof useScriptoriumAnnotations>;
}) {
  const [selected, setSelected] = useState<SelectionSnapshot | null>(null);
  const [color, setColor] = useState<AnnotationTone>("purple");
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const source = useMemo(
    () => new Map(units.map((unit) => [unit.id, unit.body])),
    [units],
  );
  const frozen = useRef(false);
  const busy = useRef(false);
  const saved = useRef(false);
  const sources = useRef(source);
  useEffect(() => {
    sources.current = source;
  }, [source]);
  function dismiss() {
    frozen.current = false;
    saved.current = true;
    setSelected(null);
    setEditing(false);
    setNote("");
    setError(null);
    window.getSelection()?.removeAllRanges();
  }
  useEffect(() => {
    let frame = 0;
    const capture = () => {
      frame = 0;
      if (frozen.current || busy.current || saved.current || !reader.current)
        return;
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed) return;
      const next = captureReaderSelection(
        reader.current,
        selection,
        sources.current,
      );
      if (next) setSelected(next);
      else setSelected(null);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(capture);
    };
    const begin = (event: PointerEvent) => {
      if (
        event.target instanceof Element &&
        event.target.closest("[data-scriptorium-selection-menu]")
      )
        return;
      if (busy.current || frozen.current) return;
      saved.current = false;
      setSelected(null);
      setError(null);
    };
    const keyboard = (event: KeyboardEvent) => {
      if (
        event.key === "Escape" &&
        !busy.current &&
        document.querySelector("[data-scriptorium-selection-menu]")
      )
        dismiss();
      else {
        saved.current = false;
        schedule();
      }
    };
    document.addEventListener("selectionchange", schedule);
    document.addEventListener("pointerdown", begin, true);
    document.addEventListener("pointerup", schedule);
    document.addEventListener("touchend", schedule);
    document.addEventListener("keyup", keyboard);
    window.addEventListener("scroll", schedule, true);
    window.visualViewport?.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("selectionchange", schedule);
      document.removeEventListener("pointerdown", begin, true);
      document.removeEventListener("pointerup", schedule);
      document.removeEventListener("touchend", schedule);
      document.removeEventListener("keyup", keyboard);
      window.removeEventListener("scroll", schedule, true);
      window.visualViewport?.removeEventListener("resize", schedule);
    };
  }, [reader]);
  if (!selected) return null;
  const disabled = !state.hasScope || state.mutation.isPending;
  async function save(kind: "highlight" | "note", tone = color) {
    if (!selected || disabled || busy.current) return;
    busy.current = true;
    setError(null);
    try {
      const drafts: AnnotationDraft[] = selected.slices.map((slice) => {
        const unit = units.find((item) => item.id === slice.unitId);
        if (!unit) throw new Error("Trecho indisponível");
        return {
          ...slice,
          ordinal: unit.ordinal,
          reference: unit.reference,
          body: unit.body,
          color: tone,
          kind,
          ...(kind === "note" ? { note: note.trim() } : {}),
        };
      });
      await state.mutation.mutateAsync(drafts);
      dismiss();
    } catch {
      setError("Não foi possível salvar. Tente novamente.");
    } finally {
      busy.current = false;
    }
  }
  return (
    <AnnotationSelectionMenu
      anchor={selected.anchor}
      quote={selected.quote}
      color={color}
      disabled={disabled}
      pending={state.mutation.isPending}
      error={
        error ?? (!state.hasScope ? "Aguardando sessão de leitura…" : null)
      }
      editing={editing}
      note={note}
      onColor={(tone) => {
        setColor(tone);
        void save("highlight", tone);
      }}
      onHighlight={() => void save("highlight")}
      onNote={() => {
        frozen.current = true;
        setEditing(true);
      }}
      onNoteChange={setNote}
      onSaveNote={() => void save("note")}
      onCancel={dismiss}
    />
  );
}
