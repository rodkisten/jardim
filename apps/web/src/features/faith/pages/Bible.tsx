import { useLiveQuery } from "dexie-react-hooks";
import { readerDb, normalizeReader } from "../../../utils/reader-preferences";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetTrigger,
} from "../../../components/ui/sheet";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { BibleBreadcrumbs } from "../components/BibleBreadcrumbs";
import {
  BibleAppearance,
  defaultAppearance,
} from "../components/BibleAppearance";
import { BibleSelection } from "../components/BibleSelection";
import {
  BibleBookPicker,
  canonicalBookOrder,
} from "../components/BibleBookPicker";
import { BibleVerse, type BibleSpan } from "../components/BibleVerse";
import { useScriptoriumAnnotations } from "../components/ScriptoriumAnnotations";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import { Button } from "@rodkisten/girassol/react";
import { useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { biblePath, bookSlug, parseVerseRange } from "./bible-location";

import { parseBibleReference } from "./bible-reference";
import { useBibleStream } from "./use-bible-stream";
import { useBibleScroll } from "./use-bible-scroll";

import { ReaderNavigation } from "../../../app/ReaderNavigation";
import "./bible-reader.css";

type Edition = {
  edition_id: string;
  title: string;
  kind: string;
  label: string;
};
type Book = { book: string; chapters: number };
type Chapter = { chapter: number };

async function items<T>(path: string, signal: AbortSignal): Promise<T[]> {
  const response = await fetch("/faith/scriptorium" + path, { signal });
  if (!response.ok) throw new Error("Scriptorium indisponível");
  return ((await response.json()) as { items: T[] }).items;
}

export function Bible() {
  const savedAppearance = useLiveQuery(
    () => readerDb.preferences.get("bible"),
    [],
  );
  const appearance = savedAppearance
    ? normalizeReader(savedAppearance)
    : defaultAppearance;
  const setAppearance = (value: typeof defaultAppearance) =>
    void readerDb.preferences.put({ ...normalizeReader(value), id: "bible" });
  const [referenceInput, setReferenceInput] = useState("");
  const [referenceError, setReferenceError] = useState(false);
  const [navigatorOpen, setNavigatorOpen] = useState(false);
  const [navigatorStep, setNavigatorStep] = useState<
    "book" | "chapter" | "verse"
  >("book");
  const location = useLocation();
  const navigate = useNavigate();
  const [, , , slug, chapter, verses] = location.pathname.split("/");
  const search = new URLSearchParams(location.searchStr);
  const immersive = search.get("immersive") === "1";
  const catalog = useQuery({
    queryKey: ["scriptorium", "catalog"],
    queryFn: ({ signal }) => items<Edition>("", signal),
  });
  const editions = (catalog.data ?? []).filter((e) => e.kind === "bible");
  const edition = search.get("edition") ?? editions[0]?.edition_id ?? "";
  const query = (params: Record<string, string>) =>
    "/bible?" + new URLSearchParams({ edition, ...params });
  const books = useQuery({
    queryKey: ["bible", edition, "books"],
    enabled: !!edition,
    queryFn: ({ signal }) => items<Book>(query({}), signal),
  });
  const book = books.data?.find((b) => bookSlug(b.book) === slug)?.book;
  const chapters = useQuery({
    queryKey: ["bible", edition, book, "chapters"],
    enabled: !!book,
    queryFn: ({ signal }) =>
      items<Chapter>(query({ book: book ?? "" }), signal),
  });
  const spans = useQuery({
    queryKey: ["bible", edition, book, chapter],
    enabled: !!book && !!chapter,
    queryFn: ({ signal }) =>
      items<BibleSpan>(
        query({ book: book ?? "", chapter: chapter ?? "" }),
        signal,
      ),
  });
  const go = (path: string, selected = edition) => {
    const target = path.split("/")[4];
    const targetBook = books.data?.find(
      (b) => bookSlug(b.book) === path.split("/")[3],
    )?.book;
    if (
      target &&
      (target !== chapter || targetBook !== book || selected !== edition)
    )
      anchor.current = { edition: selected, book: targetBook, chapter: target };
    void navigate({
      href:
        path +
        "?" +
        new URLSearchParams({
          edition: selected,
          ...(immersive ? { immersive: "1" } : {}),
        }),
    });
  };
  const infinite = appearance.navigation === "infinite";
  const anchor = useRef({ edition, book, chapter });
  if (
    anchor.current.edition !== edition ||
    !infinite ||
    !anchor.current.chapter ||
    !anchor.current.book
  )
    anchor.current = { edition, book, chapter };
  const sequence = useQuery({
    queryKey: ["bible", edition, "sequence"],
    enabled: infinite && !!edition,
    queryFn: ({ signal }) =>
      items<{ book: string; chapter: number }>(
        query({ sequence: "1" }),
        signal,
      ),
    staleTime: 300_000,
  });
  const adjacent =
    sequence.data &&
    [...sequence.data].sort(
      (a, b) =>
        canonicalBookOrder.findIndex(
          (name) => bookSlug(name) === bookSlug(a.book),
        ) -
          canonicalBookOrder.findIndex(
            (name) => bookSlug(name) === bookSlug(b.book),
          ) || a.chapter - b.chapter,
    );
  const stream = useBibleStream<BibleSpan>({
    edition,
    book: anchor.current.book ?? "",
    initialChapter: Number(anchor.current.chapter),
    chapters: chapters.data ?? [],
    adjacent,
    enabled: infinite && !!chapter,
    load: (number, signal) =>
      items<BibleSpan>(
        query({ book: book ?? "", chapter: String(number) }),
        signal,
      ),
    loadCursor: (cursor, signal) =>
      items<BibleSpan>(
        query({ book: cursor.book, chapter: String(cursor.chapter) }),
        signal,
      ),
  });
  const scroll = useBibleScroll({
    enabled: infinite && !!chapter && !verses,
    pageCount: stream.data?.pages.length ?? 0,
    onChapter: (number, activeBook) => {
      if (String(number) !== chapter || (activeBook && activeBook !== book))
        void navigate({
          href:
            biblePath(activeBook ?? book, number) +
            "?" +
            new URLSearchParams(location.searchStr),
          replace: true,
          resetScroll: false,
        });
    },
    onPrevious: () => {
      if (stream.hasPreviousPage && !stream.isFetching)
        void stream.fetchPreviousPage();
    },
    onPreload: () => {
      if (stream.hasNextPage && !stream.isFetching) void stream.fetchNextPage();
    },
  });
  const range = verses ? parseVerseRange(verses) : undefined;
  const annotations = useScriptoriumAnnotations(edition);
  const firstVerse = range?.[0];
  const loaded = spans.isSuccess;
  const lastPosition = useLiveQuery(
    () => readerDb.positions.get(edition),
    [edition],
  );
  useEffect(() => {
    if (edition && book && chapter && loaded && spans.data?.length)
      void readerDb.positions
        .put({
          id: edition,
          path: location.pathname,
          label: book + " " + chapter + (verses ? ":" + verses : ""),
        })
        .catch(() => undefined);
  }, [edition, book, chapter, verses, loaded, spans.data, location.pathname]);
  useEffect(() => {
    if (loaded && firstVerse)
      document
        .querySelector('[data-verse="' + firstVerse + '"]')
        ?.scrollIntoView({ block: "start" });
  }, [loaded, firstVerse, chapter, book, edition]);
  const chapterIndex =
    chapters.data?.findIndex((c) => String(c.chapter) === chapter) ?? -1;
  const previous =
    chapterIndex > 0 ? chapters.data?.[chapterIndex - 1] : undefined;
  const next =
    chapterIndex >= 0 ? chapters.data?.[chapterIndex + 1] : undefined;
  const orderedBooks = canonicalBookOrder
    .map(
      (name) =>
        books.data?.find((item) => bookSlug(item.book) === bookSlug(name))
          ?.book,
    )
    .filter((name): name is string => !!name);
  const bookIndex = book ? orderedBooks.indexOf(book) : -1;
  const previousBook = bookIndex > 0 ? orderedBooks[bookIndex - 1] : undefined;
  const nextBook = bookIndex >= 0 ? orderedBooks[bookIndex + 1] : undefined;
  const previousBookChapters = useQuery({
    queryKey: ["bible", edition, previousBook, "chapters"],
    enabled: !!previousBook && !previous && !!chapter,
    queryFn: ({ signal }) =>
      items<Chapter>(query({ book: previousBook ?? "" }), signal),
  });
  const nextBookChapters = useQuery({
    queryKey: ["bible", edition, nextBook, "chapters"],
    enabled: !!nextBook && !next && !!chapter,
    queryFn: ({ signal }) =>
      items<Chapter>(query({ book: nextBook ?? "" }), signal),
  });
  const previousPath = previous
    ? biblePath(book, previous.chapter)
    : previousBook && previousBookChapters.data?.length
      ? biblePath(previousBook, previousBookChapters.data.at(-1)?.chapter)
      : undefined;
  const nextPath = next
    ? biblePath(book, next.chapter)
    : nextBook && nextBookChapters.data?.length
      ? biblePath(nextBook, nextBookChapters.data[0].chapter)
      : undefined;
  return (
    <section
      className="bible-reader-shell mx-auto max-w-2xl space-y-3"
      style={
        {
          "--reader-paper": {
            system: "var(--background)",
            graphite: "#202124",
            sepia: "#e8dcc3",
            ivory: "#faf8f2",
            oled: "#000",
          }[appearance.paper],
        } as CSSProperties
      }
    >
      <header className="bible-reader-header sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-border bg-background py-2">
        <ReaderNavigation pathname={location.pathname} />
        <Button
          variant="ghost"
          aria-label="Capítulo anterior"
          disabled={!previousPath}
          onClick={() => previousPath && go(previousPath)}
        >
          <ChevronLeft className="size-5" />
        </Button>
        <Sheet
          open={navigatorOpen}
          onOpenChange={(open) => {
            setNavigatorOpen(open);
            if (open) setNavigatorStep(book ? "chapter" : "book");
          }}
        >
          <SheetTrigger asChild>
            <button type="button" className="min-w-0 flex-1 text-center">
              <span
                key={book + ":" + chapter}
                className="bible-chapter-title flex items-center justify-center gap-1 font-semibold"
              >
                {book ? book + " " + (chapter ?? "") : "Sagrada Escritura"}
                <ChevronDown className="size-4" />
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                {editions.find((e) => e.edition_id === edition)?.title ??
                  "Escolher edição"}
              </span>
            </button>
          </SheetTrigger>
          <SheetContent
            side="bottom"
            className="max-h-[85dvh] overflow-y-auto rounded-t-xl p-4"
          >
            <SheetHeader>
              <SheetTitle>Navegar na Bíblia</SheetTitle>
              <SheetDescription>
                Escolha a edição, o livro e o capítulo.
              </SheetDescription>
            </SheetHeader>
            <div className="space-y-3">
              <form
                className="flex gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  const path = parseBibleReference(
                    referenceInput,
                    (books.data ?? []).map((b) => b.book),
                  );
                  setReferenceError(!path);
                  if (path) {
                    go(path);
                    setNavigatorOpen(false);
                    setReferenceInput("");
                  }
                }}
              >
                <input
                  className="min-w-0 flex-1 rounded-md border border-border bg-background px-3 text-base"
                  aria-label="Referência bíblica"
                  list="bible-reference-books"
                  placeholder="Jo 3:16"
                  value={referenceInput}
                  onChange={(event) => {
                    setReferenceInput(event.target.value);
                    setReferenceError(false);
                  }}
                />
                <Button type="submit">Ir</Button>
              </form>
              <datalist id="bible-reference-books">
                {(books.data ?? []).map((b) => (
                  <option key={b.book} value={b.book + " "} />
                ))}
              </datalist>
              {referenceError && (
                <p role="alert" className="text-xs text-muted-foreground">
                  Referência não reconhecida. Ex.: Romanos 8 ou Gn 1:1-5.
                </p>
              )}
              <Select
                value={edition}
                onValueChange={(value) => {
                  setNavigatorStep("book");
                  go(biblePath(), value);
                }}
              >
                <SelectTrigger aria-label="Edição" className="w-full">
                  <SelectValue placeholder="Escolher edição" />
                </SelectTrigger>
                <SelectContent>
                  {editions.map((e) => (
                    <SelectItem key={e.edition_id} value={e.edition_id}>
                      {e.title} · {e.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
                {(["book", "chapter", "verse"] as const).map((step, i) => (
                  <button
                    key={step}
                    type="button"
                    disabled={
                      (step === "chapter" && !book) ||
                      (step === "verse" && !chapter)
                    }
                    aria-pressed={navigatorStep === step}
                    className="rounded-md px-2 py-2 text-sm aria-pressed:bg-background disabled:opacity-40"
                    onClick={() => setNavigatorStep(step)}
                  >
                    {["Livro", "Capítulo", "Versículo"][i]}
                  </button>
                ))}
              </div>
              {navigatorStep === "book" && (
                <BibleBookPicker
                  books={books.data ?? []}
                  book={book}
                  onSelect={(value) => {
                    go(biblePath(value));
                    setNavigatorStep("chapter");
                  }}
                />
              )}
              {navigatorStep === "chapter" && book && (
                <div className="grid grid-cols-6 gap-2">
                  {chapters.data?.map((c) => (
                    <Button
                      variant="outline"
                      type="button"
                      key={c.chapter}
                      aria-pressed={String(c.chapter) === chapter}
                      onClick={() => {
                        go(biblePath(book, c.chapter));
                        setNavigatorStep("verse");
                      }}
                      className="rounded-lg border p-2 aria-pressed:bg-muted aria-pressed:text-foreground"
                    >
                      {c.chapter}
                    </Button>
                  ))}
                </div>
              )}

              {navigatorStep === "verse" && chapter && (
                <div className="space-y-3">
                  <Button
                    variant="outline"
                    onClick={() => {
                      go(biblePath(book, Number(chapter)));
                      setNavigatorOpen(false);
                    }}
                  >
                    Ler capítulo inteiro
                  </Button>
                  <div className="grid grid-cols-6 gap-2">
                    {[...new Set((spans.data ?? []).map((s) => s.verse))].map(
                      (v) => (
                        <Button
                          key={v}
                          variant="outline"
                          onClick={() => {
                            go(biblePath(book, Number(chapter), String(v)));
                            setNavigatorOpen(false);
                          }}
                        >
                          {v}
                        </Button>
                      ),
                    )}
                  </div>
                  {spans.isFetching && (
                    <p className="text-sm">Carregando versículos…</p>
                  )}
                  {spans.isSuccess && !spans.data.length && (
                    <p className="text-sm text-muted-foreground">
                      Nenhum versículo indexado neste capítulo.
                    </p>
                  )}
                </div>
              )}
            </div>
          </SheetContent>
        </Sheet>
        <Button
          variant="ghost"
          aria-label="Próximo capítulo"
          disabled={!nextPath}
          onClick={() => nextPath && go(nextPath)}
        >
          <ChevronRight className="size-5" />
        </Button>

        <BibleAppearance value={appearance} onChange={setAppearance} />
      </header>
      {!immersive && (
        <BibleBreadcrumbs
          book={book}
          chapter={chapter}
          verses={verses}
          onBible={() => go(biblePath())}
          onBook={() => {
            setNavigatorStep("chapter");
            setNavigatorOpen(true);
          }}
        />
      )}
      <p className="text-xs text-muted-foreground">
        Índice experimental · podem faltar versículos. Confira o original.
      </p>
      {range && (
        <BibleSelection
          edition={edition}
          key={location.pathname}
          spans={(spans.data ?? []).filter(
            (s) => s.verse >= range[0] && s.verse <= range[1],
          )}
          label={
            book +
            " " +
            chapter +
            ":" +
            range[0] +
            (range[1] !== range[0] ? "–" + range[1] : "")
          }
          clear={() => go(biblePath(book, Number(chapter)))}
        />
      )}
      {!chapter &&
        lastPosition &&
        /^\/fe\/biblia\/[a-z0-9-]+\/[0-9]+(?:\/[0-9-]+)?$/.test(
          lastPosition.path,
        ) && (
          <Button variant="outline" onClick={() => go(lastPosition.path)}>
            Continuar lendo · {lastPosition.label}
          </Button>
        )}
      {!chapter && (
        <Button
          variant="outline"
          onClick={() => {
            setNavigatorStep(book ? "chapter" : "book");
            setNavigatorOpen(true);
          }}
        >
          Escolher livro e capítulo
        </Button>
      )}
      {(catalog.isError ||
        books.isError ||
        chapters.isError ||
        spans.isError) && (
        <p role="alert">Não foi possível carregar o índice.</p>
      )}
      {books.isSuccess && !books.data.length && (
        <p>Índice ainda não disponível para esta edição.</p>
      )}
      {spans.isSuccess && !spans.data.length && (
        <p>Capítulo ainda não indexado.</p>
      )}
      <div
        className="rounded-lg px-2 py-2"
        style={{
          backgroundColor: {
            system: undefined,
            graphite: "#202124",
            sepia: "#e8dcc3",
            ivory: "#faf8f2",
            oled: "#000",
          }[appearance.paper],
          color: {
            system: undefined,
            graphite: "#eee",
            sepia: "#493e2d",
            ivory: "#252525",
            oled: "#eee",
          }[appearance.paper],
          fontSize: appearance.size,
          lineHeight: appearance.leading,
          fontFamily: appearance.font !== "sans" ? "Georgia, serif" : "inherit",
        }}
      >
        <div ref={scroll.root} className="bible-stream">
          {infinite && <div ref={scroll.top} className="h-px" />}
          {(infinite
            ? (stream.data?.pages ?? [])
            : [
                {
                  book: book ?? "",
                  chapter: Number(chapter),
                  spans: spans.data ?? [],
                },
              ]
          ).map((page, index, pages) => (
            <section
              key={page.book + ":" + page.chapter}
              data-bible-book={page.book}
              data-bible-chapter={page.chapter}
            >
              {infinite &&
                (index === 0 || pages[index - 1]?.book !== page.book) && (
                  <div className="bible-book-divider">
                    <span aria-hidden="true">✦</span>
                    <small>Sagrada Escritura</small>
                    <h2>{page.book}</h2>
                  </div>
                )}
              {infinite && (
                <h3 className="bible-chapter-divider">
                  Capítulo {page.chapter}
                </h3>
              )}
              {page.spans.map((s, i) => (
                <div
                  className={
                    appearance.layout === "continuous" ? "contents" : undefined
                  }
                  key={s.id + ":" + s.sequence}
                >
                  {s.verse > (page.spans[i - 1]?.verse ?? 0) + 1 && (
                    <p className="my-2 rounded-md border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
                      Versículos {(page.spans[i - 1]?.verse ?? 0) + 1}–
                      {s.verse - 1} ainda não indexados.
                    </p>
                  )}
                  <BibleVerse
                    continuous={appearance.layout === "continuous"}
                    key={s.id + ":" + s.sequence}
                    span={s}
                    edition={edition}
                    state={annotations}
                    selected={
                      page.book === book &&
                      String(page.chapter) === chapter &&
                      !!range &&
                      s.verse >= range[0] &&
                      s.verse <= range[1]
                    }
                    select={() => {
                      const start =
                        range &&
                        page.book === book &&
                        String(page.chapter) === chapter
                          ? Math.min(range[0], s.verse)
                          : s.verse;
                      const end =
                        range &&
                        page.book === book &&
                        String(page.chapter) === chapter
                          ? Math.max(range[1], s.verse)
                          : s.verse;
                      go(
                        biblePath(
                          page.book,
                          page.chapter,
                          start === end ? String(start) : start + "-" + end,
                        ),
                      );
                    }}
                  />
                </div>
              ))}
            </section>
          ))}
          {infinite && <div ref={scroll.sentinel} className="h-4" />}
          {infinite && stream.isFetchingNextPage && (
            <p className="text-center text-xs opacity-70">
              Carregando próximo capítulo…
            </p>
          )}
          {infinite && stream.isError && (
            <Button variant="outline" onClick={() => void stream.refetch()}>
              Tentar novamente
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
