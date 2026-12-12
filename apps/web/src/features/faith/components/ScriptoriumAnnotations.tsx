import { useEffect, useMemo, useRef, useState } from "react";
import {
  displayReference,
  editorialBlocks,
  resolveFootnote,
  type Footnote,
} from "./scriptorium-editorial";
import {
  AnnotationSelectionMenu,
  annotationTones as tones,
} from "./AnnotationSelectionMenu";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Input } from "@rodkisten/girassol/react";
import { Bookmark, Highlighter, NotebookPen, Trash2 } from "lucide-react";

import { db } from "../../../utils/db";
import { liveQuery } from "dexie";
import {
  synchronizeAnnotations,
  type LocalAnnotation,
} from "@rodkisten/jardim-local-db";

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
  ordinal?: number;
  reference?: string;
  body?: string;
  kind: "bookmark" | "highlight" | "note";
  color?: string;
  note?: string;
  start?: number;
  end?: number;
};
const endpoint = "/faith/scriptorium/annotations";
export function useScriptoriumAnnotations(edition: string) {
  const client = useQueryClient();
  const scope = useQuery({
    queryKey: ["scriptorium", "annotation-owner"],
    queryFn: async ({ signal }) => {
      const response = await fetch(endpoint + "?scope=1", { signal });
      if (!response.ok) throw Error("Sessão indisponível");
      const data = (await response.json()) as { owner: string };
      if (typeof data.owner !== "string" || !data.owner)
        throw Error("Sessão inválida");
      return data.owner;
    },
    staleTime: 0,
    retry: false,
  });
  const owner = scope.isError ? undefined : scope.data;
  const [pending, setPending] = useState(0);
  const [syncStatus, setSyncStatus] = useState<
    "idle" | "syncing" | "offline" | "error"
  >("idle");
  const key = ["scriptorium", "annotations", owner, edition];
  const query = useQuery({
    queryKey: key,
    enabled: Boolean(owner && edition),
    networkMode: "always",
    queryFn: async (): Promise<Annotation[]> =>
      owner ? db.listAnnotations(owner, edition) : [],
  });
  useEffect(() => {
    if (!owner || !edition) return;
    const subscription = liveQuery(() =>
      db.listAnnotations(owner, edition),
    ).subscribe({
      next: (items) =>
        client.setQueryData(
          ["scriptorium", "annotations", owner, edition],
          items,
        ),
      error: (error) => console.error("Annotation cache", error),
    });
    return () => subscription.unsubscribe();
  }, [owner, edition, client]);
  useEffect(() => {
    if (!owner || !edition) return;
    setPending(0);
    setSyncStatus("idle");
    const controller = new AbortController();
    let active = true;
    let running = false;
    let requested = false;
    const refresh = async () => {
      if (!active) return;
      if (running) {
        requested = true;
        return;
      }
      if (!navigator.onLine) {
        setSyncStatus("offline");
        return;
      }
      running = true;
      requested = false;
      setSyncStatus("syncing");
      try {
        const scopedFetch: typeof fetch = async (input, init) => {
          if (!active) throw Error("Annotation scope closed");
          const response = await fetch(input, {
            ...init,
            signal: controller.signal,
          });
          if (response.status === 401 || response.status === 403) {
            await client.invalidateQueries({
              queryKey: ["scriptorium", "annotation-owner"],
            });
          }
          return response;
        };
        await synchronizeAnnotations(
          db,
          owner,
          edition,
          scopedFetch,
          async () => {
            if (!active) return;
            const response = await scopedFetch(
              endpoint + "?" + new URLSearchParams({ edition }),
              {
                headers: { "X-Annotation-Owner": owner },
              },
            );
            if (!response.ok) throw Error("Annotation refresh failed");
            if (!active) return;
            const data = (await response.json()) as {
              items: Omit<LocalAnnotation, "key" | "owner" | "edition">[];
            };
            if (
              !Array.isArray(data.items) ||
              data.items.some(
                (item) =>
                  !item ||
                  typeof item.id !== "string" ||
                  !Number.isSafeInteger(item.unit_id) ||
                  !["highlight", "bookmark", "note"].includes(item.kind),
              )
            ) {
              throw Error("Invalid annotation snapshot");
            }
            if (active) {
              await db.reconcileAnnotations(owner, edition, data.items);
            }
          },
        );
        if (active) setSyncStatus("idle");
      } catch (error) {
        if (active) setSyncStatus("error");
        console.warn("Annotation sync deferred", error);
      } finally {
        running = false;
        if (active && requested) void refresh();
      }
    };
    void refresh();
    const subscription = liveQuery(() =>
      db.annotationOutbox
        .where("[owner+edition]")
        .equals([owner, edition])
        .count(),
    ).subscribe({
      next: (count) => {
        setPending(count);
        if (count) void refresh();
      },
      error: (error) => console.error("Annotation outbox", error),
    });
    const offline = () => setSyncStatus("offline");
    const focus = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", focus);
    window.addEventListener("offline", offline);
    window.addEventListener("online", refresh);
    return () => {
      active = false;
      controller.abort();
      subscription.unsubscribe();
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", offline);
      document.removeEventListener("visibilitychange", focus);
    };
  }, [owner, edition, client]);
  const mutation = useMutation({
    networkMode: "always",
    mutationFn: async (value: Draft | string) => {
      if (!owner) throw Error("Sessão indisponível");
      if (typeof value === "string")
        await db.deleteAnnotation(owner, edition, value);
      else
        await db.createAnnotation({
          owner,
          edition,
          unit_id: value.unitId,
          kind: value.kind,
          color: value.color ?? null,
          note: value.note ?? null,
          ordinal: value.ordinal,
          reference: value.reference,
          body: value.body,
          start_offset: value.start ?? null,
          end_offset: value.end ?? null,
        });
    },
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
  });
  return { query, mutation, pending, syncStatus, hasScope: Boolean(owner) };
}
export function AnnotatedUnit({
  unit,
  state,
  immersive = false,
  editorial = false,
  footnotes,
  onFootnote,
}: {
  unit: { id: number; ordinal?: number; reference: string; body: string };
  immersive?: boolean;
  editorial?: boolean;
  footnotes?: Map<string, Footnote[]>;
  onFootnote?: (value: Footnote) => void;
  state: ReturnType<typeof useScriptoriumAnnotations>;
}) {
  const paragraph = useRef<HTMLDivElement>(null);
  const blocks = useMemo(
    () =>
      editorial
        ? editorialBlocks(unit.body)
        : [{ start: 0, end: unit.body.length, kind: "paragraph" as const }],
    [editorial, unit.body],
  );
  const markerRanges = useMemo(
    () =>
      editorial
        ? blocks.flatMap((block) =>
            block.kind === "note" || block.kind === "rule"
              ? []
              : Array.from(
                  unit.body
                    .slice(block.start, block.end)
                    .matchAll(/\[(\d+)\]/g),
                  (match) => ({
                    start: block.start + match.index,
                    end: block.start + match.index + match[0].length,
                    number: match[1]!,
                  }),
                ),
          )
        : [],
    [blocks, editorial, unit.body],
  );
  const [color, setColor] = useState("purple");
  const [toolsOpen, setToolsOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState("");
  const [selected, setSelected] = useState<{
    start: number;
    end: number;
  } | null>(null);
  const entries = (state.query.data ?? []).filter(
    (item) => item.unit_id === unit.id,
  );
  const bookmark = entries.find(
    (item) =>
      item.kind === "bookmark" &&
      item.start_offset === null &&
      item.end_offset === null,
  );
  const highlights = entries.filter((item) => item.kind === "highlight");
  function captureSelection() {
    const selection = window.getSelection();
    const element = paragraph.current;
    if (
      !selection ||
      !element ||
      !selection.rangeCount ||
      selection.isCollapsed
    )
      return;
    const range = selection.getRangeAt(0);
    if (
      !element.contains(range.startContainer) ||
      !element.contains(range.endContainer)
    )
      return;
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
  useEffect(() => {
    if (immersive) return;
    const handle = () => {
      if (document.getSelection()?.isCollapsed === false) captureSelection();
    };
    document.addEventListener("selectionchange", handle);
    return () => document.removeEventListener("selectionchange", handle);
  });
  function mark() {
    if (!selected) return;
    state.mutation.mutate(
      {
        unitId: unit.id,
        ordinal: unit.ordinal,
        reference: unit.reference,
        body: unit.body,
        kind: "highlight",
        color,
        ...selected,
      },
      {
        onSuccess: () => setSelected(null),
      },
    );
  }
  const boundaries = [
    ...new Set([
      0,
      unit.body.length,
      ...markerRanges.flatMap((marker) => [marker.start, marker.end]),
      ...highlights.flatMap((item) => [
        item.start_offset ?? 0,
        item.end_offset ?? unit.body.length,
      ]),
    ]),
  ]
    .filter((value) => value >= 0 && value <= unit.body.length)
    .sort((a, b) => a - b);
  const disabled =
    !state.hasScope || state.mutation.isPending || !state.query.isSuccess;
  return (
    <article className="space-y-1">
      {!immersive && (
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[11px] font-medium text-muted-foreground">
            {editorial ? displayReference(unit.reference) : unit.reference}
            {bookmark ? " · Marcado" : ""}
          </h3>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              aria-label="Ferramentas de anotação"
              aria-expanded={toolsOpen}
              onClick={() => setToolsOpen(!toolsOpen)}
            >
              <Highlighter className="size-4" />
            </Button>
            {toolsOpen && (
              <>
                <Button
                  variant="ghost"
                  disabled={disabled}
                  aria-label="Marcador"
                  aria-pressed={Boolean(bookmark)}
                  onClick={() =>
                    state.mutation.mutate(
                      bookmark?.id ?? {
                        unitId: unit.id,
                        ordinal: unit.ordinal,
                        reference: unit.reference,
                        body: unit.body,
                        kind: "bookmark",
                      },
                    )
                  }
                >
                  <Bookmark
                    className="size-4"
                    fill={bookmark ? "currentColor" : "none"}
                  />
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
                <Button
                  variant="ghost"
                  aria-label="Adicionar nota"
                  onClick={() => setEditing(!editing)}
                >
                  <NotebookPen className="size-4" />
                </Button>
              </>
            )}
          </div>
        </div>
      )}
      <div
        ref={paragraph}
        onPointerUp={captureSelection}
        onKeyUp={captureSelection}
        onTouchEnd={captureSelection}
        className={
          editorial
            ? "scriptorium-prose"
            : "whitespace-pre-wrap break-words font-serif text-[length:inherit] leading-[1.8]"
        }
      >
        {blocks.map((block) => {
          const offsets = [
            block.start,
            ...boundaries.filter(
              (offset) => offset > block.start && offset < block.end,
            ),
            block.end,
          ];
          return (
            <span
              key={block.start}
              className={
                editorial
                  ? "scriptorium-block scriptorium-" + block.kind
                  : undefined
              }
            >
              {offsets.slice(0, -1).map((start, index) => {
                const end = offsets[index + 1]!;
                const active = highlights.find(
                  (item) =>
                    (item.start_offset ?? 0) <= start &&
                    (item.end_offset ?? unit.body.length) >= end,
                );
                const marker = markerRanges.find(
                  (item) => item.start <= start && item.end >= end,
                );
                const footnote =
                  marker &&
                  resolveFootnote(footnotes, marker.number, unit.ordinal ?? 0);
                return (
                  <span
                    key={start}
                    role={footnote && onFootnote ? "button" : undefined}
                    tabIndex={footnote && onFootnote ? 0 : undefined}
                    aria-label={
                      footnote && onFootnote
                        ? "Abrir nota " + footnote.number
                        : undefined
                    }
                    onClick={
                      footnote && onFootnote
                        ? () => {
                            if (window.getSelection()?.isCollapsed !== false)
                              onFootnote(footnote);
                          }
                        : undefined
                    }
                    onKeyDown={
                      footnote && onFootnote
                        ? (event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              onFootnote(footnote);
                            }
                          }
                        : undefined
                    }
                    className={[
                      active ? tones[active.color ?? "purple"] : "",
                      footnote && onFootnote ? "scriptorium-footnote-link" : "",
                    ].join(" ")}
                  >
                    {unit.body.slice(start, end)}
                  </span>
                );
              })}
            </span>
          );
        })}
      </div>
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
      {!immersive && toolsOpen && (
        <div className="flex flex-wrap items-center gap-2">
          {Object.keys(tones).map((tone) => (
            <button
              key={tone}
              type="button"
              aria-label={"Cor: " + tone}
              aria-pressed={color === tone}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => setColor(tone)}
              className={
                "size-6 rounded-full border aria-pressed:ring-2 ring-foreground " +
                tones[tone]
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
        </div>
      )}
      {entries
        .filter((item) => item.kind === "note")
        .map((item) => (
          <div
            key={item.id}
            className="flex items-start gap-2 rounded-lg bg-muted p-3"
          >
            <div className="min-w-0 flex-1 space-y-1">
              {item.start_offset !== null && item.end_offset !== null && (
                <blockquote className="border-l-2 border-border pl-2 text-xs text-muted-foreground">
                  {unit.body.slice(item.start_offset, item.end_offset)}
                </blockquote>
              )}
              <p className="whitespace-pre-wrap break-words text-sm">
                {item.note}
              </p>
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
                {
                  unitId: unit.id,
                  ordinal: unit.ordinal,
                  reference: unit.reference,
                  body: unit.body,
                  kind: "note",
                  note: note.trim(),
                  ...(selected ?? {}),
                },
                {
                  onSuccess: () => {
                    setNote("");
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
