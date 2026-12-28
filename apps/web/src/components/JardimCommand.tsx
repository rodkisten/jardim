
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Command } from "@rodkisten/girassol/react/cmdk";
import { useNavigate, useSearch } from "@tanstack/react-router";
import {
  Search,
  ArrowUpRight,
  BookOpen,
  X,
  Star,
  FileText,
  Compass,
  ScanText,
  AudioLines,
} from "lucide-react";
import {
  AnimatePresence,
  LayoutGroup,
  MotionConfig,
  motion,
  useReducedMotion,
} from "motion/react";

import { useCommandHistory } from "../features/command/hooks/useCommandHistory";
import { useCommandEntries } from "../features/command/hooks/useCommandEntries";
import { SearchHighlight } from "./SearchHighlight";
import {
  parseQuery,
  serializeQuery,
  matchesFilters,
  type Filter,
  type Source,
} from "../features/command/lib/query";
import { QueryFilters } from "../features/command/components/QueryFilters";

/* -------------------------------------------------------------------------- */
/* Motion                                                                     */
/* -------------------------------------------------------------------------- */

const COMMAND_MOTION = {
  surface: {
    type: "spring",
    stiffness: 340,
    damping: 28,
    mass: 0.8,
  },
  selection: {
    type: "spring",
    stiffness: 420,
    damping: 32,
    mass: 0.75,
  },
  press: {
    type: "spring",
    stiffness: 560,
    damping: 26,
    mass: 0.55,
  },
  favorite: {
    type: "spring",
    stiffness: 460,
    damping: 18,
    mass: 0.6,
  },
} as const;

/* -------------------------------------------------------------------------- */
/* Liquid Glass                                                               */
/* -------------------------------------------------------------------------- */

const commandGlassSurface = [
  "fixed inset-x-3 z-50 mx-auto max-w-2xl",
  "top-[max(12px,env(safe-area-inset-top))]",
  "sm:top-[12vh]",

  "isolate flex flex-col overflow-hidden",
  "max-h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-24px)]",

  "rounded-[28px] border-0",
  "text-foreground outline-none",

  // Optical material.
  "bg-[color-mix(in_srgb,var(--background)_42%,transparent)]",
  "dark:bg-[color-mix(in_srgb,var(--background)_42%,transparent)]",

  "backdrop-blur-[24px]",
  "backdrop-saturate-[1.65]",

  // Reflected ambient light.
  "bg-[image:radial-gradient(ellipse_at_10%_0%,rgba(255,255,255,.09),transparent_52%)]",

  // Depth and internal reflections.
  "shadow-[0_2px_8px_#0002,0_16px_48px_#0004,0_32px_90px_#0003,inset_0_1px_1px_#ffffff24,inset_0_-1px_1px_#ffffff12]",

  // Optical rim, not a solid border.
  "before:pointer-events-none",
  "before:absolute before:inset-0 before:z-20",
  "before:rounded-[inherit]",
  "before:p-px before:content-['']",
  "before:opacity-[.22]",

  "before:bg-[conic-gradient(from_25deg,transparent,#fff9,transparent_27%,#fff3_44%,#fffc_58%,transparent_77%,#fff9)]",

  "before:[mask-image:linear-gradient(#fff_0_0),linear-gradient(#fff_0_0)]",
  "before:[mask-clip:content-box,border-box]",
  "before:[mask-composite:exclude]",

  // Radix entrance and exit.
  "motion-safe:data-[state=open]:animate-in",
  "motion-safe:data-[state=open]:fade-in-0",
  "motion-safe:data-[state=open]:zoom-in-95",
  "motion-safe:data-[state=closed]:animate-out",
  "motion-safe:data-[state=closed]:fade-out-0",
  "motion-safe:data-[state=closed]:zoom-out-95",
  "duration-200 origin-top",

  // Accessibility and browser fallbacks.
  "supports-[not(backdrop-filter:blur(1px))]:bg-background/95",
  "contrast-more:bg-background",
  "contrast-more:backdrop-blur-none",
  "contrast-more:before:hidden",
  "[@media(prefers-reduced-transparency:reduce)]:bg-background",
  "[@media(prefers-reduced-transparency:reduce)]:backdrop-filter-none",
].join(" ");

const commandOverlay = [
  "fixed inset-0 z-50",
  "bg-black/30 dark:bg-black/40",
  "motion-safe:data-[state=open]:animate-in",
  "motion-safe:data-[state=open]:fade-in-0",
  "motion-safe:data-[state=closed]:animate-out",
  "motion-safe:data-[state=closed]:fade-out-0",
  "duration-200",
].join(" ");

const commandSelectionGlass = [
  "pointer-events-none absolute inset-0",
  "rounded-[17px]",

  "bg-[linear-gradient(145deg,rgba(255,255,255,.18),rgba(255,255,255,.045))]",
  "dark:bg-[linear-gradient(145deg,rgba(255,255,255,.14),rgba(255,255,255,.035))]",

  "shadow-[0_2px_8px_#0001,inset_0_1px_1px_#ffffff30,inset_0_-1px_1px_#ffffff0d]",

  "contrast-more:bg-muted",
  "contrast-more:ring-2",
  "contrast-more:ring-inset",
  "contrast-more:ring-primary",
].join(" ");

const commandIconGlass = [
  "grid size-10 shrink-0 place-items-center",
  "rounded-[13px]",

  "bg-foreground/[.055]",
  "bg-[image:radial-gradient(ellipse_at_20%_0%,rgba(255,255,255,.10),transparent_80%)]",

  "shadow-[0_1px_3px_#0001,inset_0_1px_1px_#ffffff15]",

  "text-muted-foreground",
  "transition-colors duration-150",
  "group-data-[selected=true]:text-foreground",
].join(" ");

const commandGlassButton = [
  "relative grid size-11 shrink-0 place-items-center",
  "touch-manipulation rounded-full",
  "bg-foreground/[.055]",
  "text-muted-foreground",

  "shadow-[0_1px_3px_#0001,inset_0_1px_1px_#ffffff18]",

  "transition-colors duration-150",
  "hover:bg-foreground/[.10]",
  "hover:text-foreground",

  "focus-visible:outline-none",
  "focus-visible:ring-2",
  "focus-visible:ring-primary/70",
].join(" ");

const commandFavoriteButton = [
  "grid size-11 shrink-0 place-items-center",
  "touch-manipulation rounded-[14px]",
  "text-muted-foreground",
  "transition-colors duration-150",

  "hover:bg-foreground/[.06]",
  "hover:text-primary",

  "aria-pressed:text-primary",

  "focus-visible:outline-none",
  "focus-visible:ring-2",
  "focus-visible:ring-primary/70",
].join(" ");

const commandItemClassName = [
  "group relative isolate",
  "flex min-w-0 flex-1 cursor-pointer",
  "touch-manipulation items-center gap-3",
  "rounded-[17px] px-2.5 py-2.5",
  "text-left outline-none",

  "text-foreground",
  "transition-colors duration-150",

  "data-[selected=true]:text-foreground",
  "aria-disabled:pointer-events-none",
  "aria-disabled:opacity-50",
].join(" ");

const commandDivider = [
  "h-px shrink-0",
  "bg-[linear-gradient(90deg,transparent,var(--border)_20%,var(--border)_80%,transparent)]",
  "opacity-40",
].join(" ");

/* -------------------------------------------------------------------------- */
/* Command helpers                                                            */
/* -------------------------------------------------------------------------- */

function categoryOf(entry: {
  key: string;
  description: string;
}): Source {
  if (entry.key.startsWith("audio:")) return "Áudio";
  if (entry.key.startsWith("alexandria:")) return "Alexandria";
  if (entry.key.startsWith("bible:")) return "Bíblia";
  if (entry.key.startsWith("library:")) return "Acervo";

  if (
    entry.key.startsWith("/") ||
    entry.key.startsWith("faith:") ||
    entry.key.startsWith("settings:")
  ) {
    return "Navegação";
  }

  if (entry.description.startsWith("OCR · ")) return "OCR";

  return "Notas";
}

function iconOf(source: Source) {
  switch (source) {
    case "Acervo":
    case "Alexandria":
    case "Bíblia":
      return BookOpen;

    case "OCR":
      return ScanText;

    case "Áudio":
      return AudioLines;

    case "Navegação":
      return Compass;

    default:
      return FileText;
  }
}

/* -------------------------------------------------------------------------- */
/* Jardim Command                                                             */
/* -------------------------------------------------------------------------- */

export function JardimCommand() {
  const reduceMotion = useReducedMotion();
  const selectionId = useId();

  const open = useSearch({
    from: "__root__",
    select: (search) => search.overlay === "command",
  });

  const overlayNavigate = useNavigate();

  const setOpen = (
    value: boolean | ((previous: boolean) => boolean),
  ) =>
    void overlayNavigate({
      to: ".",
      search: (old: Record<string, unknown>) => ({
        ...old,
        overlay: (
          typeof value === "function"
            ? value(old.overlay === "command")
            : value
        )
          ? ("command" as const)
          : undefined,
      }),
    });

  const raw = useSearch({
    from: "__root__",
    select: (search) => search.commandQuery ?? "",
  });

  const { text: urlQuery, filters } = useMemo(
    () => parseQuery(raw),
    [raw],
  );

  const [draft, setDraft] = useState(urlQuery);
  const [query, setQuery] = useState(urlQuery);

  const [selectedKey, setSelectedKey] = useState("");

  const pendingUrl = useRef<string | null>(null);

  const updateQuery = (text: string, next: Filter[]) =>
    void overlayNavigate({
      to: ".",
      replace: true,
      search: (old: Record<string, unknown>) => ({
        ...old,
        commandQuery: serializeQuery(text, next) || undefined,
      }),
    });

  useEffect(() => {
    if (!open) {
      pendingUrl.current = null;
      return;
    }

    if (pendingUrl.current === urlQuery) {
      pendingUrl.current = null;
      return;
    }

    setDraft(urlQuery);
    setQuery(urlQuery);
  }, [urlQuery, open]);

  useEffect(() => {
    if (!open || draft === urlQuery) return;

    const timer = setTimeout(() => {
      setQuery(draft);
      pendingUrl.current = draft;
      updateQuery(draft, filters);
    }, 180);

    return () => clearTimeout(timer);
  }, [draft, raw, open]);

  const setFilters = (next: Filter[]) => {
    pendingUrl.current = draft;
    setQuery(draft);
    updateQuery(draft, next);
  };

  const { history, storageError, remember } =
    useCommandHistory(open);

  const {
    entries,
    libraryUnavailable,
    audioUnavailable,
  } = useCommandEntries(query, history);

  const favorites = useMemo(
    () =>
      new Set(
        history
          .filter((item) => item.favorite)
          .map((item) => item.key),
      ),
    [history],
  );

  const visible = entries.filter((entry) =>
    matchesFilters(
      filters,
      categoryOf(entry),
      favorites.has(entry.key),
    ),
  );

  // Keep cmdk selection valid when filters or results change.
  const activeKey = visible.some(
    (entry) => entry.key === selectedKey,
  )
    ? selectedKey
    : (visible[0]?.key ?? "");

  function activate(entry: (typeof entries)[number]) {
    void remember(entry.key);
    setOpen(false);
    entry.run();
  }

  useEffect(() => {
    function keyboard(event: KeyboardEvent) {
      if (
        (event.metaKey || event.ctrlKey) &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        setOpen((value) => !value);
      }
    }

    window.addEventListener("keydown", keyboard);

    return () =>
      window.removeEventListener("keydown", keyboard);
  }, []);

  const press = reduceMotion
    ? undefined
    : { scale: 0.89 };

  return (
    <MotionConfig reducedMotion="user">
      <motion.button
        type="button"
        aria-label="Abrir busca global"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-keyshortcuts="Meta+K Control+K"
        onClick={() => setOpen(true)}
        whileTap={press}
        transition={COMMAND_MOTION.press}
        className={[
          "ml-auto flex min-h-11 items-center gap-2",
          "touch-manipulation rounded-xl px-2.5",
          "text-muted-foreground",
          "hover:bg-foreground/[.05]",
          "focus-visible:outline-none",
          "focus-visible:ring-2 focus-visible:ring-primary/70",
        ].join(" ")}
      >
        <Search
          aria-hidden="true"
          className="size-5"
        />

        <kbd
          aria-hidden="true"
          className={[
            "hidden rounded-md px-1.5 py-0.5",
            "bg-foreground/[.055]",
            "font-sans text-[11px]",
            "shadow-[inset_0_1px_1px_#ffffff15]",
            "sm:inline",
          ].join(" ")}
        >
          ⌘K
        </kbd>
      </motion.button>

      <Command.Dialog
        open={open}
        onOpenChange={setOpen}
        value={activeKey}
        onValueChange={setSelectedKey}
        shouldFilter={false}
        loop
        vimBindings={false}
        label="Pesquisa global"
        overlayClassName={commandOverlay}
        contentClassName={commandGlassSurface}
      >
        <LayoutGroup id={selectionId}>
          {/* Search header */}

          <div className="relative z-10 flex shrink-0 items-center gap-3 px-4 py-2">
            <motion.div
              initial={false}
              animate={{
                scale: reduceMotion
                  ? 1
                  : draft
                    ? 0.92
                    : 1,
              }}
              transition={COMMAND_MOTION.surface}
              className="grid size-7 shrink-0 place-items-center text-primary"
            >
              <Search
                aria-hidden="true"
                className="size-5"
                strokeWidth={2.25}
              />
            </motion.div>

            <Command.Input
              value={draft}
              onValueChange={setDraft}
              onKeyDown={(event) => {
                if (
                  event.key === "Backspace" &&
                  !draft &&
                  filters.length
                ) {
                  event.preventDefault();
                  setFilters(filters.slice(0, -1));
                }
              }}
              placeholder="O que você procura?"
              aria-label="Pesquisar no Jardim"
              className={[
                "min-h-12 min-w-0 flex-1",
                "appearance-none bg-transparent",
                "py-3 text-base font-medium",
                "text-foreground outline-none",
                "placeholder:font-normal",
                "placeholder:text-muted-foreground",
              ].join(" ")}
            />

            <motion.button
              type="button"
              aria-label="Fechar pesquisa"
              onClick={() => setOpen(false)}
              whileTap={press}
              transition={COMMAND_MOTION.press}
              className={commandGlassButton}
            >
              <X
                aria-hidden="true"
                className="size-[18px]"
                strokeWidth={2.25}
              />
            </motion.button>
          </div>

          <div
            aria-hidden="true"
            className={commandDivider}
          />

          {/* Query filters */}

          <div className="relative z-10 shrink-0">
            <QueryFilters
              filters={filters}
              onChange={setFilters}
            />
          </div>

          {/* Scrollable results */}

          <Command.List
            className={[
              "relative z-10 min-h-0 flex-1",
              "max-h-[55dvh]",
              "overflow-x-hidden overflow-y-auto",
              "overscroll-contain",
              "scroll-py-2",
              "p-2",
              "[-webkit-overflow-scrolling:touch]",
              "[scrollbar-width:thin]",
            ].join(" ")}
          >
            {libraryUnavailable && (
              <p
                role="status"
                className="px-3 py-2 text-xs text-muted-foreground"
              >
                Alexandria e Bíblia indisponíveis nesta
                pesquisa.
              </p>
            )}

            {audioUnavailable && (
              <p
                role="status"
                className="px-3 py-2 text-xs text-muted-foreground"
              >
                Transcrições indisponíveis nesta pesquisa.
              </p>
            )}

            {storageError && (
              <p
                role="status"
                className="px-3 py-2 text-xs text-muted-foreground"
              >
                Histórico local indisponível.
              </p>
            )}

            {visible.length > 0 && (
              <p
                role="status"
                className={[
                  "px-3 pb-2 pt-2.5",
                  "text-[10px] font-semibold",
                  "uppercase tracking-[.10em]",
                  "text-muted-foreground",
                ].join(" ")}
              >
                {query ? "Resultados" : "Acesso rápido"}
                {" · "}
                <span className="tabular-nums">
                  {visible.length}
                </span>
              </p>
            )}

            <motion.div
              layoutScroll
              className="space-y-0.5"
            >
              {visible.map((entry) => {
                const kind = categoryOf(entry);
                const Icon = iconOf(kind);
                const favorite = favorites.has(entry.key);
                const selected = activeKey === entry.key;

                return (
                  <div
                    key={entry.key}
                    className="relative flex items-center gap-0.5"
                  >
                    <Command.Item
                      value={entry.key}
                      onSelect={() => activate(entry)}
                      className={commandItemClassName}
                    >
                      {/* Shared liquid selection lens */}

                      {selected && (
                        <motion.span
                          aria-hidden="true"
                          layoutId={
                            reduceMotion
                              ? undefined
                              : `${selectionId}-liquid-selection`
                          }
                          initial={false}
                          transition={
                            COMMAND_MOTION.selection
                          }
                          className={commandSelectionGlass}
                        />
                      )}

                      {/* Category icon */}

                      <motion.span
                        aria-hidden="true"
                        initial={false}
                        animate={{
                          scale:
                            selected && !reduceMotion
                              ? 1.04
                              : 1,
                        }}
                        transition={
                          COMMAND_MOTION.selection
                        }
                        className={[
                          "relative z-10",
                          commandIconGlass,
                        ].join(" ")}
                      >
                        <Icon
                          className="size-[17px]"
                          strokeWidth={1.8}
                        />
                      </motion.span>

                      {/* Result content */}

                      <span className="relative z-10 min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold leading-5">
                          <SearchHighlight
                            text={entry.label}
                            query={query}
                          />
                        </span>

                        <span className="mt-0.5 block truncate text-xs leading-4 text-muted-foreground">
                          <SearchHighlight
                            text={entry.description}
                            query={query}
                          />
                        </span>
                      </span>

                      {/* Category metadata */}

                      <span className="relative z-10 hidden shrink-0 text-[11px] text-muted-foreground sm:inline">
                        {kind}
                      </span>

                      {/* Animated navigation arrow */}

                      <motion.span
                        aria-hidden="true"
                        initial={false}
                        animate={{
                          x:
                            selected && !reduceMotion
                              ? 1
                              : 0,
                          y:
                            selected && !reduceMotion
                              ? -1
                              : 0,
                          opacity: selected ? 1 : 0.45,
                        }}
                        transition={
                          COMMAND_MOTION.selection
                        }
                        className="relative z-10 shrink-0"
                      >
                        <ArrowUpRight
                          className="size-4 text-muted-foreground"
                          strokeWidth={1.8}
                        />
                      </motion.span>
                    </Command.Item>

                    {/* Favorite control */}

                    <motion.button
                      type="button"
                      aria-label={
                        (favorite
                          ? "Remover dos favoritos "
                          : "Favoritar ") + entry.label
                      }
                      aria-pressed={favorite}
                      onClick={() =>
                        void remember(
                          entry.key,
                          !favorite,
                        )
                      }
                      whileTap={press}
                      transition={COMMAND_MOTION.press}
                      className={commandFavoriteButton}
                    >
                      <AnimatePresence
                        initial={false}
                        mode="wait"
                      >
                        <motion.span
                          key={
                            favorite
                              ? "favorite"
                              : "not-favorite"
                          }
                          aria-hidden="true"
                          initial={{
                            scale: reduceMotion ? 1 : 0.65,
                            opacity: reduceMotion ? 1 : 0,
                          }}
                          animate={{
                            scale: 1,
                            opacity: 1,
                          }}
                          exit={{
                            scale: reduceMotion ? 1 : 0.65,
                            opacity: 0,
                          }}
                          transition={
                            COMMAND_MOTION.favorite
                          }
                          className="grid place-items-center"
                        >
                          <Star
                            className={[
                              "size-4",
                              favorite
                                ? "fill-current"
                                : "",
                            ].join(" ")}
                            strokeWidth={1.8}
                          />
                        </motion.span>
                      </AnimatePresence>
                    </motion.button>
                  </div>
                );
              })}
            </motion.div>

            {/* Empty state */}

            {!visible.length && (
              <motion.div
                initial={{
                  opacity: reduceMotion ? 1 : 0,
                  y: reduceMotion ? 0 : 4,
                }}
                animate={{
                  opacity: 1,
                  y: 0,
                }}
                transition={COMMAND_MOTION.surface}
                role="status"
                className="flex flex-col items-center gap-3 px-5 py-10 text-center"
              >
                <span
                  aria-hidden="true"
                  className={[
                    "grid size-14 place-items-center",
                    "rounded-[20px]",
                    "bg-foreground/[.045]",
                    "shadow-[inset_0_1px_1px_#ffffff15]",
                  ].join(" ")}
                >
                  <Search
                    className="size-6 text-muted-foreground"
                    strokeWidth={1.5}
                  />
                </span>

                <div>
                  <p className="text-sm font-medium">
                    Nenhum resultado encontrado.
                  </p>

                  <p className="mt-1 text-xs text-muted-foreground">
                    Tente outro termo ou ajuste os filtros.
                  </p>
                </div>
              </motion.div>
            )}
          </Command.List>

          {/* Keyboard hints */}

          <div
            aria-hidden="true"
            className={commandDivider}
          />

          <div className="relative z-10 hidden shrink-0 items-center justify-center gap-4 px-4 py-3 text-[11px] text-muted-foreground sm:flex">
            <span className="flex items-center gap-1.5">
              <kbd className="rounded-md bg-foreground/[.055] px-1.5 py-0.5 font-sans">
                ↑ ↓
              </kbd>
              Navegar
            </span>

            <span className="flex items-center gap-1.5">
              <kbd className="rounded-md bg-foreground/[.055] px-1.5 py-0.5 font-sans">
                ↵
              </kbd>
              Abrir
            </span>

            <span className="flex items-center gap-1.5">
              <kbd className="rounded-md bg-foreground/[.055] px-1.5 py-0.5 font-sans">
                Esc
              </kbd>
              Fechar
            </span>
          </div>
        </LayoutGroup>
      </Command.Dialog>
    </MotionConfig>
  );
}
