import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { AlexandriaImport } from "./AlexandriaImport";
import { FidesBibliography } from "./FidesBibliography";
import { FaithPublications } from "./FaithPublications";
import { ScriptoriumUpload } from "./ScriptoriumUpload";
import { ScriptoriumMemory } from "./ScriptoriumMemory";
import { ScriptoriumReader } from "./ScriptoriumReader";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Search } from "lucide-react";
import { Button, Input } from "@rodkisten/girassol/react";

type Edition = {
  edition_id: string;
  title: string;
  label: string;
  kind: string;
};
type Unit = {
  id: number;
  reference: string;
  body: string;
  edition_id?: string;
};
async function items<T>(path: string, signal: AbortSignal): Promise<T[]> {
  const response = await fetch("/faith/scriptorium" + path, {
    signal,
    credentials: "same-origin",
  });
  if (!response.ok) throw new Error("Biblioteca indisponível");
  return (await response.json()).items;
}
export function Scriptorium({ bibleOnly = false }: { bibleOnly?: boolean }) {
  const { work } = useSearch({ from: "/faith" });
  const navigate = useNavigate({ from: "/faith" });
  const edition = work ?? "";
  const sourceMode = Boolean(edition);
  const setEdition = (value: string) =>
    void navigate({ search: (old) => ({ ...old, work: value || undefined }) });
  const [memory, setMemory] = useState(false);
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const catalog = useQuery({
    queryKey: ["scriptorium", "catalog"],
    queryFn: ({ signal }) => items<Edition>("", signal),
  });
  const results = useQuery({
    queryKey: ["scriptorium", "search", search, edition],
    enabled: Boolean(search),
    queryFn: ({ signal }) =>
      items<Unit>(
        "/search?" +
          new URLSearchParams({ q: search, ...(edition ? { edition } : {}) }),
        signal,
      ),
  });
  const editions = (catalog.data ?? []).filter(
    (item) => !bibleOnly || item.kind === "bible",
  );
  const visible = (results.data ?? []).filter(
    (unit) =>
      !bibleOnly ||
      editions.some((item) => item.edition_id === unit.edition_id),
  );
  return (
    <section className="min-w-0 space-y-5">
      <header className="space-y-1">
        <h2 className="jardim-editorial text-3xl">Scriptorium</h2>
        <p className="text-sm text-muted-foreground">
          Sua biblioteca de fé e estudo.
        </p>
      </header>
      {bibleOnly && (
        <Link
          to="/fe/biblia"
          className="block rounded-lg border border-border p-3"
        >
          Navegar por livros e capítulos
        </Link>
      )}
      <Button
        variant="outline"
        aria-pressed={memory}
        onClick={() => setMemory(!memory)}
      >
        {memory ? "Voltar à biblioteca" : "Memória"}
      </Button>
      {memory ? (
        <ScriptoriumMemory />
      ) : (
        <>
          {!bibleOnly && !sourceMode && (
            <>
              <FidesBibliography />
              <details className="rounded-lg border border-border p-3">
                <summary className="cursor-pointer text-sm font-semibold">
                  Publicações da Bibliotheca
                </summary>
                <div className="mt-3">
                  <FaithPublications
                    tag="bibliotheca"
                    empty="As bibliografias publicadas aparecerão aqui."
                  />
                </div>
              </details>
            </>
          )}
          <details className="rounded-lg border border-border p-3">
            <summary className="cursor-pointer text-sm text-muted-foreground">
              Gerenciar acervo
            </summary>
            <ScriptoriumUpload bibleOnly={bibleOnly} />
            <AlexandriaImport bibleOnly={bibleOnly} />
          </details>
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              setSearch(draft.trim());
            }}
          >
            <Input
              aria-label="Pesquisar na biblioteca"
              placeholder="Palavra ou referência"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
            <Button type="submit" aria-label="Pesquisar">
              <Search className="size-4" />
            </Button>
          </form>
          {catalog.isPending && <p role="status">Carregando biblioteca…</p>}
          {catalog.isError && (
            <Button variant="outline" onClick={() => void catalog.refetch()}>
              Tentar novamente
            </Button>
          )}
          <div className="grid gap-2">
            {editions.map((item) =>
              item.kind === "bible" ? (
                <div
                  key={item.edition_id}
                  className="rounded-xl border border-border bg-card p-3"
                >
                  <Link
                    to="/fe/biblia"
                    search={{ edition: item.edition_id }}
                    className="flex items-center gap-3 py-2"
                  >
                    <BookOpen className="size-5" />
                    <span className="min-w-0">
                      <span className="block font-semibold">{item.title}</span>
                      <span className="block text-xs text-muted-foreground">
                        {item.label} · Ler por capítulos
                      </span>
                    </span>
                  </Link>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setEdition(
                        edition === item.edition_id ? "" : item.edition_id,
                      );
                    }}
                  >
                    {sourceMode && edition === item.edition_id
                      ? "Fechar fonte"
                      : "Consultar páginas originais"}
                  </Button>
                </div>
              ) : (
                <button
                  type="button"
                  key={item.edition_id}
                  aria-pressed={edition === item.edition_id}
                  onClick={() => {
                    setEdition(
                      edition === item.edition_id ? "" : item.edition_id,
                    );
                  }}
                  className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 text-left aria-pressed:border-primary"
                >
                  <BookOpen className="size-6 shrink-0" />
                  <span className="min-w-0">
                    <span className="block font-semibold">{item.title}</span>
                    <span className="block text-sm text-muted-foreground">
                      {item.label}
                    </span>
                  </span>
                </button>
              ),
            )}
          </div>
          {catalog.isSuccess && !editions.length && (
            <p className="text-sm text-muted-foreground">
              Nenhuma obra importada.
            </p>
          )}
          {sourceMode && edition && !search && (
            <ScriptoriumReader
              key={edition}
              edition={edition}
              title={
                editions.find((item) => item.edition_id === edition)?.title
              }
              label={
                editions.find((item) => item.edition_id === edition)?.label
              }
            />
          )}
          {search && results.isPending && <p role="status">Pesquisando…</p>}
          {search && results.isError && (
            <Button variant="outline" onClick={() => void results.refetch()}>
              Repetir pesquisa
            </Button>
          )}
          {search && results.isSuccess && !visible.length && (
            <p>Nenhum resultado.</p>
          )}
          {search &&
            visible.map((unit) => (
              <article
                key={unit.id}
                className="space-y-2 rounded-xl border border-border p-4"
              >
                <h3 className="font-semibold">{unit.reference}</h3>
                <p className="whitespace-pre-wrap break-words leading-relaxed">
                  {unit.body}
                </p>
              </article>
            ))}
        </>
      )}
    </section>
  );
}
