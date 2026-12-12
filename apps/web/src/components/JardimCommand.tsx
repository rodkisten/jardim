import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { Search, ArrowUpRight, BookOpen, X, Star } from "lucide-react";
import { useCommandHistory } from "../features/command/hooks/useCommandHistory";
import { useCommandEntries } from "../features/command/hooks/useCommandEntries";

import { SearchHighlight } from './SearchHighlight';

export function JardimCommand() {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const open = useSearch({
    from: "__root__",
    select: (search) => search.overlay === "command",
  });
  const overlayNavigate = useNavigate();
  const setOpen = (value: boolean | ((previous: boolean) => boolean)) =>
    void overlayNavigate({
      to: ".",
      search: (old) => ({
        ...old,
        overlay: (
          typeof value === "function" ? value(old.overlay === "command") : value
        )
          ? ("command" as const)
          : undefined,
      }),
    });
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const { history, storageError, remember } = useCommandHistory(open);
  const entries = useCommandEntries(query, history);
  const current = Math.min(selected, Math.max(0, entries.length - 1));
  useEffect(() => {
    if (open)
      dialog.current
        ?.querySelector('[data-command-current="true"]')
        ?.scrollIntoView({ block: "nearest" });
  }, [open, current]);
  function activate(index: number) {
    const entry = entries[index];
    if (!entry) return;
    void remember(entry.key);
    entry.run();
  }
  useEffect(() => {
    function keyboard(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
    }
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  }, []);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      element.showModal();
      input.current?.focus();
    }
    if (!open && element.open) element.close();
  }, [open]);
  return (
    <>
      <button
        type="button"
        aria-label="Abrir busca global"
        onClick={() => setOpen(true)}
        className="ml-auto flex items-center gap-2 rounded-lg p-2 text-muted-foreground"
      >
        <Search className="size-5" />
        <kbd className="hidden rounded border border-border px-1 text-xs sm:inline">
          ⌘K
        </kbd>
      </button>
      <dialog
        ref={dialog}
        onCancel={(event) => {
          event.preventDefault();
          setOpen(false);
        }}
        onClose={() => {
          setQuery("");
          setSelected(0);
        }}
        className="jardim-command-dialog fixed inset-x-0 top-[max(12px,env(safe-area-inset-top))] m-auto max-h-[80dvh] w-[calc(100%_-_24px)] max-w-lg overflow-hidden rounded-2xl border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-black/60"
        aria-label="Jardim Command"
      >
        <div className="flex items-center gap-3 border-b border-border p-3">
          <Search className="size-5 shrink-0 text-primary" />
          <input
            ref={input}
            aria-label="Pesquisar comandos e memórias"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setSelected(0);
            }}
            placeholder="O que você procura?"
            className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none"
            onKeyDown={(event) => {
              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                setSelected(
                  Math.max(
                    0,
                    Math.min(
                      entries.length - 1,
                      current + (event.key === "ArrowDown" ? 1 : -1),
                    ),
                  ),
                );
              }
              if (event.key === "Enter") {
                event.preventDefault();
                activate(current);
              }
            }}
          />
          <button
            type="button"
            aria-label="Fechar"
            onClick={() => setOpen(false)}
            className="rounded-lg p-2"
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="max-h-[60dvh] space-y-1 overflow-y-auto p-2">
          {storageError && (
            <p role="status" className="p-2 text-xs text-muted-foreground">
              Histórico local indisponível.
            </p>
          )}
          {entries.map((entry, index) => (
            <div key={entry.key} className="flex items-center gap-1">
              <button
                type="button"
                data-command-current={index === current}
                onClick={() => activate(index)}
                className={
                  "flex w-full items-center gap-3 rounded-xl p-3 text-left " +
                  (index === current ? "bg-muted" : "")
                }
              >
                <BookOpen className="size-4 shrink-0 text-primary" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    <SearchHighlight text={entry.label} query={query} />
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    <SearchHighlight text={entry.description} query={query} />
                  </span>
                </span>
                <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" />
              </button>
              <button
                type="button"
                aria-label={"Favoritar " + entry.label}
                aria-pressed={
                  !!history.find((item) => item.key === entry.key)?.favorite
                }
                onClick={() =>
                  void remember(
                    entry.key,
                    !history.find((item) => item.key === entry.key)?.favorite,
                  )
                }
                className="shrink-0 rounded-lg p-2 text-primary"
              >
                <Star
                  className={
                    "size-4 " +
                    (history.find((item) => item.key === entry.key)?.favorite
                      ? "fill-current"
                      : "")
                  }
                />
              </button>
            </div>
          ))}
          {!entries.length && (
            <p className="p-5 text-center text-sm text-muted-foreground">
              Nenhum resultado encontrado.
            </p>
          )}
        </div>
        <p className="border-t border-border p-3 text-xs text-muted-foreground">
          ↑ ↓ Navegar · Enter Abrir · Esc Fechar
        </p>
      </dialog>
    </>
  );
}
