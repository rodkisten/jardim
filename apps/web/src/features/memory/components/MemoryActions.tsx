import { useEffect, useState } from "react";
import { DropdownMenu } from "radix-ui";
import {
  ChevronLeft,
  Ellipsis,
  Pencil,
  Trash2,
  Maximize,
  Minimize,
  Type,
} from "lucide-react";
import { TagInput } from "../../../components/TagInput";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { Button, Input } from "@rodkisten/girassol/react";
import type { Memory } from "@rodkisten/jardim-contracts";
import { DiaryEditor } from "../../diary/components/DiaryEditor";
import { db } from "../../../utils/db";
import { attachmentIds } from "../../../utils/attachments";
import { hasMarkdownBlockers } from "../../../utils/update-guard";
import type { Draft } from "../../../utils/draft";
export function MemoryActions({
  memory,
  children,
}: {
  memory: Memory;
  children?:
    | import("react").ReactNode
    | ((actions: import("react").ReactNode) => import("react").ReactNode);
}) {
  const [draft, setDraft] = useState<Draft | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const navigate = useNavigate({ from: "/memories/$id" });
  const { mode = "idle", reader } = useSearch({ from: "/memories/$id" });
  const setMode = (value: "idle" | "edit" | "delete") =>
    void navigate({
      search: (old) => ({ ...old, mode: value === "idle" ? undefined : value }),
    });
  useEffect(() => {
    if (mode !== "edit") {
      setDraft(null);
      return;
    }
    setDraft({
      title: memory.title,
      body: memory.body.replace(/\[anexo:[a-f0-9-]{36}\]/gi, "").trim(),
      tags: memory.tags.join(", "),
      document: memory.richDocument ?? null,
    });
  }, [mode, memory.id]);
  function edit() {
    setMode("edit");
  }
  async function apply() {
    if (busy) return;
    if (mode === "edit" && hasMarkdownBlockers()) {
      setError("Corrija o Markdown antes de salvar.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (mode === "delete") {
        await db.change(memory.id, null);
        await navigate({ to: "/timeline" });
      } else if (draft) {
        await db.change(memory.id, {
          title: draft.title,
          body: [
            draft.body,
            ...attachmentIds(memory.body).map((id) => "[anexo:" + id + "]"),
          ].join("\n\n"),
          tags: [
            ...new Set(
              draft.tags
                .split(",")
                .map((tag) => tag.trim())
                .filter(Boolean),
            ),
          ],
          richDocument: draft.document ?? undefined,
        });
        setMode("idle");
      }
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Não foi possível alterar a memória.",
      );
    } finally {
      setBusy(false);
    }
  }
  const actions = (
    <div className="flex shrink-0 justify-end">
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <button
            type="button"
            aria-label="Ações da memória"
            className="grid size-10 place-items-center rounded-lg text-muted-foreground hover:bg-muted"
          >
            <Ellipsis className="size-5" />
          </button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={4}
            className="z-50 min-w-40 rounded-xl border border-border bg-card p-1 shadow-lg"
          >
            <DropdownMenu.Item
              onSelect={() =>
                void navigate({
                  search: (old) => ({
                    ...old,
                    reader: reader === "focus" ? undefined : "focus",
                  }),
                })
              }
              className="flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm outline-none focus:bg-muted"
            >
              {reader === "focus" ? (
                <Minimize className="size-4" />
              ) : (
                <Maximize className="size-4" />
              )}
              {reader === "focus" ? "Sair do foco" : "Modo foco"}
            </DropdownMenu.Item>
            <DropdownMenu.Item
              onSelect={() =>
                void navigate({
                  search: (old) => ({ ...old, reader: "settings" }),
                })
              }
              className="flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm outline-none focus:bg-muted"
            >
              <Type className="size-4" /> Tipografia
            </DropdownMenu.Item>
            <DropdownMenu.Separator className="my-1 h-px bg-border" />
            <DropdownMenu.Item
              onSelect={edit}
              className="flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm outline-none focus:bg-muted"
            >
              <Pencil className="size-4" /> Editar
            </DropdownMenu.Item>
            <DropdownMenu.Item
              onSelect={() => setMode("delete")}
              className="flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm text-destructive outline-none focus:bg-muted"
            >
              <Trash2 className="size-4" /> Excluir
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </div>
  );
  return (
    <section className="min-w-0 space-y-2">
      {mode === "idle" ? null : (
        <div
          className={
            mode === "edit"
              ? "min-w-0 space-y-3 pb-8"
              : "space-y-3 rounded-xl border border-border p-3"
          }
        >
          {mode === "edit" && draft ? (
            <>
              <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-border/50 bg-background/95 py-2 backdrop-blur">
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() => setMode("idle")}
                >
                  <ChevronLeft className="size-4" /> Cancelar
                </Button>
                <span className="text-xs text-muted-foreground">
                  Editar nota
                </span>
                <Button disabled={busy} onClick={() => void apply()}>
                  {busy ? "Salvando…" : "Concluir"}
                </Button>
              </header>
              <Input
                aria-label="Título (opcional)"
                placeholder="Automático pelo primeiro H1"
                maxLength={160}
                className="jardim-editorial border-0 bg-transparent px-0 text-xl shadow-none focus-visible:ring-0"
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
              <DiaryEditor
                draft={draft}
                onChange={(body, document) =>
                  setDraft((previous) =>
                    previous ? { ...previous, body, document } : previous,
                  )
                }
              />
              <TagInput
                value={draft.tags}
                onChange={(tags) =>
                  setDraft((previous) =>
                    previous ? { ...previous, tags } : previous,
                  )
                }
              />
            </>
          ) : (
            <p>Excluir esta memória? A alteração será registrada localmente.</p>
          )}
          {mode === "delete" && (
            <div className="flex gap-2">
              <Button
                className="flex-1 sm:flex-none"
                disabled={busy}
                onClick={() => void apply()}
              >
                {busy
                  ? "Salvando…"
                  : mode === "delete"
                    ? "Confirmar exclusão"
                    : "Salvar alterações"}
              </Button>
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => setMode("idle")}
              >
                Cancelar
              </Button>
            </div>
          )}
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {mode === "idle" &&
        (typeof children === "function" ? (
          children(actions)
        ) : (
          <>
            {actions}
            {children}
          </>
        ))}
    </section>
  );
}
