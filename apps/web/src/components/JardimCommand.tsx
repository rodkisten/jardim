import { useEffect, useState } from "react";
import { Command } from "@rodkisten/girassol/react/cmdk";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { Search, ArrowUpRight, BookOpen, X, Star } from "lucide-react";
import { useCommandHistory } from "../features/command/hooks/useCommandHistory";
import { useCommandEntries } from "../features/command/hooks/useCommandEntries";

import { SearchHighlight } from './SearchHighlight';

export function JardimCommand() {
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
  const { history, storageError, remember } = useCommandHistory(open);
  const entries = useCommandEntries(query, history);
  function activate(entry: (typeof entries)[number]) {
    void remember(entry.key);
    setOpen(false);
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
    if (!open) setQuery("");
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
      <Command.Dialog
        open={open}
        onOpenChange={setOpen}
        shouldFilter={false}
        loop
        vimBindings={false}
        label="Pesquisa global"
        overlayClassName="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
        contentClassName="fixed inset-x-3 top-[max(12px,env(safe-area-inset-top))] z-50 mx-auto max-w-2xl overflow-hidden rounded-2xl border border-border bg-card text-foreground shadow-2xl sm:top-[12vh]"
      >
        <div className="flex items-center gap-3 border-b border-border p-3">
          <Search className="size-5 shrink-0 text-primary" />
          <Command.Input
            value={query}
            onValueChange={setQuery}
            placeholder="O que você procura?"
            className="min-w-0 flex-1 bg-transparent py-3 text-base outline-none"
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
        <Command.List className="max-h-[55dvh] overflow-y-auto overscroll-contain p-2">
          {storageError && (
            <p role="status" className="p-2 text-xs text-muted-foreground">
              Histórico local indisponível.
            </p>
          )}
          {entries.map((entry) => (
            <div key={entry.key} className="flex items-center gap-1">
              <Command.Item
                value={entry.key}
                onSelect={() => activate(entry)}
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-xl p-3 text-left data-[selected=true]:bg-muted"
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
              </Command.Item>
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
        </Command.List>
        <p className="border-t border-border p-3 text-xs text-muted-foreground">
          ↑ ↓ Navegar · Enter Abrir · Esc Fechar
        </p>
      </Command.Dialog>
    </>
  );
}
