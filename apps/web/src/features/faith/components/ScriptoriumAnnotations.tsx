import { useEffect, useMemo, useState } from "react";
import { scriptureRuns, runOffsets } from "./scriptorium-scripture";
import type { ScriptureTarget } from "./ScriptoriumBiblePopover";
import {
  displayReference,
  editorialBlocks,
  resolveFootnote,
  type Footnote,
} from "./scriptorium-editorial";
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
export type AnnotationDraft = {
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
    mutationFn: async (value: AnnotationDraft | AnnotationDraft[] | string) => {
      if (!owner) throw Error("Sessão indisponível");
      if (typeof value === "string")
        await db.deleteAnnotation(owner, edition, value);
      else {
        const drafts = Array.isArray(value) ? value : [value];
        // All parts of a cross-unit highlight are committed together with their outbox entries.
        await db.transaction(
          "rw",
          db.annotationCache,
          db.annotationOutbox,
          async () => {
            for (const draft of drafts) {
              await db.createAnnotation({
                owner,
                edition,
                unit_id: draft.unitId,
                kind: draft.kind,
                color: draft.color ?? null,
                note: draft.note ?? null,
                ordinal: draft.ordinal,
                reference: draft.reference,
                body: draft.body,
                start_offset: draft.start ?? null,
                end_offset: draft.end ?? null,
              });
            }
          },
        );
      }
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
  onScripture,
}: {
  unit: { id: number; ordinal?: number; reference: string; body: string };
  immersive?: boolean;
  editorial?: boolean;
  footnotes?: Map<string, Footnote[]>;
  onFootnote?: (value: Footnote) => void;
  onScripture?: (target: ScriptureTarget) => void;
  state: ReturnType<typeof useScriptoriumAnnotations>;
}) {
  const blocks = useMemo(
    () =>
      editorial
        ? editorialBlocks(unit.body)
        : [{ start: 0, end: unit.body.length, kind: "paragraph" as const }],
    [editorial, unit.body],
  );
  const hasScripture = Boolean(onScripture);
  const runsByBlock = useMemo(
    () =>
      blocks.map((block) =>
        hasScripture
          ? scriptureRuns(unit.body, block)
          : [{ start: block.start, end: block.end }],
      ),
    [blocks, unit.body, hasScripture],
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
  const [toolsOpen, setToolsOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState("");
  const entries = (state.query.data ?? []).filter(
    (item) => item.unit_id === unit.id,
  );
  const bookmark = entries.find(
    (item) =>
      item.kind === "bookmark" &&
      item.start_offset === null &&
      item.end_offset === null,
  );
  const highlights = entries.filter(
    (item) =>
      item.kind === "highlight" ||
      (item.kind === "note" &&
        item.start_offset !== null &&
        item.end_offset !== null),
  );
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
  const disabled = !state.hasScope || state.mutation.isPending;
  return (
    <article className="space-y-1">
      {!immersive && (
        <div className="flex items-center justify-between gap-2">
          <h3 className="scriptorium-unit-label text-[11px] font-medium text-muted-foreground">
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
        data-annotation-unit={unit.id}
        className={
          editorial
            ? "scriptorium-prose"
            : "whitespace-pre-wrap break-words font-serif text-[length:inherit] leading-[1.8]"
        }
      >
        {blocks.map((block, blockIndex) => {
          return (
            <span
              key={block.start}
              className={
                editorial
                  ? "scriptorium-block scriptorium-" + block.kind
                  : undefined
              }
            >
              {runsByBlock[blockIndex]!.map((run) => {
                const offsets = runOffsets(run, boundaries);
                const segments = offsets.slice(0, -1).map((start, index) => {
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
                    resolveFootnote(
                      footnotes,
                      marker.number,
                      unit.ordinal ?? 0,
                    );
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
                      data-marker-tone={
                        active ? (active.color ?? "purple") : undefined
                      }
                      className={[
                        active ? "scriptorium-marker" : "",
                        footnote && onFootnote
                          ? "scriptorium-footnote-link"
                          : "",
                      ].join(" ")}
                    >
                      {unit.body.slice(start, end)}
                    </span>
                  );
                });
                if (!run.label || !onScripture)
                  return <span key={run.start}>{segments}</span>;
                const label = run.label;
                return (
                  <span
                    key={run.start}
                    className="scriptorium-scripture-link"
                    role="button"
                    tabIndex={0}
                    aria-haspopup="dialog"
                    aria-label={"Consultar " + label + " na Bíblia"}
                    onClick={(event) => {
                      if (window.getSelection()?.isCollapsed !== false)
                        onScripture({ label, anchor: event.currentTarget });
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onScripture({ label, anchor: event.currentTarget });
                      }
                    }}
                  >
                    {segments}
                  </span>
                );
              })}
            </span>
          );
        })}
      </div>
      {!immersive &&
        toolsOpen &&
        highlights.filter((item) => item.kind === "highlight").length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {highlights
              .filter((item) => item.kind === "highlight")
              .map((item) => (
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
                },
                {
                  onSuccess: () => {
                    setNote("");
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
