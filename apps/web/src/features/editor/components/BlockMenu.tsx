import { useEffect, useState } from "react";
import { createBlockMenuEntries } from "./block-menu-entries";
import { BlockActions } from "./BlockActions";
import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { Button } from "@rodkisten/girassol/react";
import { Plus, ImagePlus } from "lucide-react";
import { Popover } from "radix-ui";
import type { ComposerAttachment } from "../../../utils/composer-store";
export function BlockMenu({
  editor,
  attachments,
  onPhoto,
}: {
  editor: Editor;
  attachments: ComposerAttachment[];
  onPhoto?: () => void;
}) {
  const [manual, setManual] = useState(false),
    [filter, setFilter] = useState(""),
    [index, setIndex] = useState(0);
  const slash = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      if (!e || !e.isEditable || !e.state.selection.empty) return null;
      const p = e.state.selection.$from;
      if (!p.parent.isTextblock || p.parent.type.name === "codeBlock")
        return null;
      const text = p.parent.textBetween(0, p.parentOffset);
      const match = text.match(/^\/([^\s/]*)$/);
      return match ? { query: match[1], from: p.start(), to: p.pos } : null;
    },
  });
  const query = manual ? filter : (slash?.query ?? "");

  const entries = createBlockMenuEntries(editor, attachments, query, onPhoto);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const slashKey = slash
    ? slash.from + ":" + slash.to + ":" + slash.query
    : null;
  useEffect(() => {
    if (!slashKey) setDismissed(null);
  }, [slashKey]);
  const open = manual || (!!slash && slashKey !== dismissed);
  function choose(i: number) {
    const entry = entries[i];
    if (!entry || entry.disabled) return;
    if (slash && !manual)
      editor
        .chain()
        .focus()
        .deleteRange({ from: slash.from, to: slash.to })
        .run();
    entry.preload?.();
    entry.run();
    setManual(false);
    setFilter("");
    setIndex(0);
  }
  useEffect(() => {
    setIndex(0);
  }, [query]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (!editor.view.dom.contains(e.target as globalThis.Node)) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        e.stopPropagation();
        setIndex((i) =>
          Math.max(
            0,
            Math.min(entries.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)),
          ),
        );
      } else if (e.key === "Enter" && entries.length) {
        e.preventDefault();
        e.stopPropagation();
        choose(index);
      } else if (e.key === "Escape") {
        setManual(false);
        e.preventDefault();
        e.stopPropagation();
        setDismissed(slashKey);
      }
    };
    editor.view.dom.addEventListener("keydown", key, true);
    return () => editor.view.dom.removeEventListener("keydown", key, true);
  });
  return (
    <div className="relative shrink-0">
      <Popover.Root
        open={open}
        onOpenChange={(next) => {
          setManual(next);
          if (!next) setDismissed(slashKey);
        }}
      >
        <div className="flex shrink-0 flex-nowrap items-center gap-1">
          <Popover.Anchor asChild>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setManual((v) => !v);
                setFilter("");
              }}
            >
              <Plus className="size-4" />{" "}
              <span className="hidden sm:inline">Inserir</span>
            </Button>
          </Popover.Anchor>
          <BlockActions editor={editor} />
          {onPhoto && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={onPhoto}
              aria-label="Foto aqui"
            >
              <ImagePlus className="size-4" />{" "}
              <span className="hidden sm:inline">Foto aqui</span>
            </Button>
          )}
        </div>
        <Popover.Portal>
          <Popover.Content
            collisionPadding={12}
            sideOffset={6}
            align="start"
            onOpenAutoFocus={(event) => event.preventDefault()}
            onCloseAutoFocus={(event) => event.preventDefault()}
            className="z-[100] max-h-[min(50dvh,var(--radix-popover-content-available-height))] w-[min(85vw,22rem)] overflow-auto rounded-xl border border-border bg-card p-1 shadow-xl"
            role="group"
            aria-label="Inserir bloco"
          >
            {manual && (
              <input
                className="w-full rounded border border-border bg-background p-2 text-base"
                placeholder="Buscar bloco"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                autoCapitalize="none"
              />
            )}
            {entries.map((entry, i) => (
              <button
                key={entry.label}
                type="button"
                disabled={entry.disabled}
                className={
                  "flex w-full items-center gap-2.5 rounded p-2 text-left text-sm disabled:opacity-50 disabled:cursor-not-allowed " +
                  (i === index ? "bg-muted" : "")
                }
                onFocus={entry.preload}
                onPointerDown={entry.preload}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(i)}
              >
                <entry.icon
                  aria-hidden="true"
                  className="size-4 shrink-0 text-muted-foreground"
                />
                <span className="min-w-0 break-words">{entry.label}</span>
              </button>
            ))}
            {!entries.length && (
              <p className="p-2 text-sm">Nenhum bloco encontrado.</p>
            )}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
