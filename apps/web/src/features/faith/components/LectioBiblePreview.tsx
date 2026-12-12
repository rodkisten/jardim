import { useQuery } from "@tanstack/react-query";
import type { BibleSpan } from "./BibleVerse";
import { bibleDisplayText } from "./bible-display-text";
import { bookSlug, parseVerseRange } from "../pages/bible-location";

async function load<T>(suffix: string, signal: AbortSignal): Promise<T[]> {
  const r = await fetch("/faith/scriptorium" + suffix, { signal });
  if (!r.ok) throw Error("Scriptorium indisponível");
  return ((await r.json()) as { items: T[] }).items;
}
export function LectioBiblePreview({
  path,
  preferredEdition,
}: {
  path: string;
  preferredEdition?: string;
}) {
  const [, , , slug, chapter, verses] = path.split("/");
  const range = verses ? parseVerseRange(verses) : undefined;
  const catalog = useQuery({
    queryKey: ["scriptorium", "catalog"],
    queryFn: ({ signal }) =>
      load<{ edition_id: string; kind: string; title: string; label: string }>(
        "",
        signal,
      ),
  });
  const selected = catalog.data?.find(
    (e) =>
      e.kind === "bible" &&
      (preferredEdition
        ? e.edition_id === preferredEdition
        : /jerusal[eé]m/i.test(e.title + " " + e.label)),
  );
  const edition = selected?.edition_id ?? "";
  const books = useQuery({
    queryKey: ["bible", edition, "books"],
    enabled: !!edition,
    queryFn: ({ signal }) =>
      load<{ book: string }>(
        "/bible?" + new URLSearchParams({ edition }),
        signal,
      ),
  });
  const book = books.data?.find((b) => bookSlug(b.book) === slug)?.book;
  const spans = useQuery({
    queryKey: ["bible", edition, book, chapter],
    enabled: !!book && (!verses || !!range) && !!chapter,
    queryFn: ({ signal }) =>
      load<BibleSpan>(
        "/bible?" +
          new URLSearchParams({
            edition,
            book: book ?? "",
            chapter: chapter ?? "",
          }),
        signal,
      ),
  });
  const rows = (spans.data ?? []).filter(
    (s) => !verses || (range && s.verse >= range[0] && s.verse <= range[1]),
  );
  return (
    <section className="space-y-2 rounded-lg border border-border p-3">
      <h4 className="text-sm font-semibold">
        {selected?.title ?? "Bíblia"} · {book ?? slug} {chapter}
        {verses ? ":" + verses : ""}
      </h4>
      <p className="text-xs text-muted-foreground">
        Tradução para estudo, distinta do texto litúrgico. Índice experimental.
      </p>
      {(catalog.isPending || books.isFetching || spans.isFetching) && (
        <p className="text-sm">Carregando…</p>
      )}
      {(catalog.isError || books.isError || spans.isError) && (
        <p role="alert">Não foi possível carregar a passagem.</p>
      )}
      {catalog.isSuccess && !edition && (
        <p className="text-sm">Edição bíblica não identificada no acervo.</p>
      )}
      {books.isSuccess && !book && (
        <p className="text-sm">Livro ainda não indexado.</p>
      )}
      {spans.isSuccess && !rows.length && (
        <p className="text-sm">Passagem ainda não indexada.</p>
      )}
      {range &&
        rows.length > 0 &&
        new Set(rows.map((s) => s.verse)).size < range[1] - range[0] + 1 && (
          <p className="text-xs text-muted-foreground">
            Há versículos ausentes nesta passagem.
          </p>
        )}
      <div className="font-serif text-lg leading-relaxed">
        {rows.map((s) => (
          <span key={s.id + ":" + s.sequence}>
            {s.sequence === 0 && (
              <sup className="mr-1 font-sans text-xs text-muted-foreground">
                {s.verse}
                {s.part}
              </sup>
            )}
            {bibleDisplayText(s)}{" "}
          </span>
        ))}
      </div>
    </section>
  );
}
