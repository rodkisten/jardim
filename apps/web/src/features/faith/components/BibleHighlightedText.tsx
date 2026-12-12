import { useRef, useState } from "react";
import { bibleDisplayMapping } from "./bible-display-text";
import type { BibleSpan } from "./BibleVerse";
import type { useScriptoriumAnnotations } from "./ScriptoriumAnnotations";

const colors: Record<string, string> = {
  yellow: "bg-amber-400/35",
  green: "bg-emerald-400/35",
  blue: "bg-blue-400/35",
  pink: "bg-pink-400/35",
  purple: "bg-violet-400/35",
};

export function BibleHighlightedText({
  span,
  state,
}: {
  span: BibleSpan;
  state: ReturnType<typeof useScriptoriumAnnotations>;
}) {
  const root = useRef<HTMLSpanElement>(null);
  const [selection, setSelection] = useState<{
    start: number;
    end: number;
  } | null>(null);
  const mapping = bibleDisplayMapping(span);
  const highlights = (state.query.data ?? []).filter(
    (a) => a.kind === "highlight" && a.unit_id === span.unit_id,
  );
  const runs: { text: string; color: string; offset: number }[] = [];
  for (const c of mapping) {
    const active = highlights.find(
      (a) =>
        (a.start_offset ?? 0) < span.start_offset + c.end &&
        (a.end_offset ?? Infinity) > span.start_offset + c.start,
    );
    const color = active
      ? (colors[active.color ?? "purple"] ?? colors.purple!)
      : "";
    const last = runs.at(-1);
    if (last?.color === color) last.text += c.char;
    else runs.push({ text: c.char, color, offset: c.start });
  }
  function capture() {
    const s = window.getSelection();
    const el = root.current;
    if (!el || !s?.rangeCount || s.isCollapsed) return;
    const range = s.getRangeAt(0);
    if (!el.contains(range.startContainer) || !el.contains(range.endContainer))
      return;
    const prefix = range.cloneRange();
    prefix.selectNodeContents(el);
    prefix.setEnd(range.startContainer, range.startOffset);
    const first = mapping[prefix.toString().length];
    const last =
      mapping[prefix.toString().length + range.toString().length - 1];
    if (first && last)
      setSelection({
        start: span.start_offset + first.start,
        end: span.start_offset + last.end,
      });
  }
  return (
    <>
      <span
        ref={root}
        onPointerUp={capture}
        onTouchEnd={capture}
        onKeyUp={capture}
      >
        {runs.map((run) => (
          <span
            key={run.offset}
            className={"box-decoration-clone rounded-sm " + run.color}
          >
            {run.text}
          </span>
        ))}
      </span>
      {selection && (
        <span className="inline-flex items-center gap-1 rounded-lg border border-border bg-background p-1 align-middle shadow-sm">
          {Object.entries(colors).map(([color, tone]) => (
            <button
              key={color}
              type="button"
              aria-label={"Destacar seleção: " + color}
              disabled={state.mutation.isPending || !state.query.isSuccess}
              className={"size-6 rounded-full border " + tone}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() =>
                state.mutation.mutate(
                  {
                    unitId: span.unit_id,
                    kind: "highlight",
                    color,
                    ...selection,
                  },
                  {
                    onSuccess: () => {
                      setSelection(null);
                      window.getSelection()?.removeAllRanges();
                    },
                  },
                )
              }
            />
          ))}
          <button
            type="button"
            aria-label="Cancelar destaque"
            className="px-2 text-xs"
            onClick={() => setSelection(null)}
          >
            ×
          </button>
        </span>
      )}
    </>
  );
}
