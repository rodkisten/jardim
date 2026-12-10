import { Link } from '@tanstack/react-router';
import { AlexandriaImport } from './AlexandriaImport';
import { ScriptoriumUpload } from './ScriptoriumUpload';
import { ScriptoriumMemory } from './ScriptoriumMemory';
import { ScriptoriumReader } from './ScriptoriumReader';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, Search } from 'lucide-react';
import { Button, Input } from '@rodkisten/girassol/react';

type Edition = { edition_id: string; title: string; label: string; kind: string };
type Unit = { id: number; reference: string; body: string; edition_id?: string };
async function items<T>(path: string, signal: AbortSignal): Promise<T[]> {
  const response = await fetch('/faith/scriptorium' + path, { signal, credentials: 'same-origin' });
  if (!response.ok) throw new Error('Biblioteca indisponível');
  return (await response.json()).items;
}
export function Scriptorium({ bibleOnly = false }: { bibleOnly?: boolean }) {
  const [memory, setMemory] = useState(false);
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');
  const [edition, setEdition] = useState('');
  const catalog = useQuery({
    queryKey: ['scriptorium', 'catalog'],
    queryFn: ({ signal }) => items<Edition>('', signal),
  });
  const results = useQuery({
    queryKey: ['scriptorium', 'search', search, edition],
    enabled: Boolean(search),
    queryFn: ({ signal }) =>
      items<Unit>(
        '/search?' + new URLSearchParams({ q: search, ...(edition ? { edition } : {}) }),
        signal,
      ),
  });
  const editions = (catalog.data ?? []).filter((item) => !bibleOnly || item.kind === 'bible');
  const visible = (results.data ?? []).filter(
    (unit) => !bibleOnly || editions.some((item) => item.edition_id === unit.edition_id),
  );
  return (
    <section className="min-w-0 space-y-5">
      <header className="space-y-1">
        <h2 className="jardim-editorial text-3xl">Scriptorium</h2>
        <p className="text-sm text-muted-foreground">Sua biblioteca de fé e estudo.</p>
      </header>
      {bibleOnly && <Link to="/fe/biblia" className="block rounded-lg border border-border p-3">Navegar por livros e capítulos</Link>}
      <Button variant="outline" aria-pressed={memory} onClick={() => setMemory(!memory)}>
        {memory ? 'Voltar à biblioteca' : 'Memoria'}
      </Button>
      {memory ? (
        <ScriptoriumMemory />
      ) : (
        <>
          <ScriptoriumUpload bibleOnly={bibleOnly} />
          <AlexandriaImport bibleOnly={bibleOnly} />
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
            {editions.map((item) => (
              <button
                type="button"
                key={item.edition_id}
                aria-pressed={edition === item.edition_id}
                onClick={() => setEdition(edition === item.edition_id ? '' : item.edition_id)}
                className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 text-left aria-pressed:border-primary"
              >
                <BookOpen className="size-6 shrink-0" />
                <span className="min-w-0">
                  <span className="block font-semibold">{item.title}</span>
                  <span className="block text-sm text-muted-foreground">{item.label}</span>
                </span>
              </button>
            ))}
          </div>
          {catalog.isSuccess && !editions.length && (
            <p className="text-sm text-muted-foreground">Nenhuma obra importada.</p>
          )}
          {edition && !search && <ScriptoriumReader key={edition} edition={edition} />}
          {search && results.isPending && <p role="status">Pesquisando…</p>}
          {search && results.isError && (
            <Button variant="outline" onClick={() => void results.refetch()}>
              Repetir pesquisa
            </Button>
          )}
          {search && results.isSuccess && !visible.length && <p>Nenhum resultado.</p>}
          {search &&
            visible.map((unit) => (
              <article key={unit.id} className="space-y-2 rounded-xl border border-border p-4">
                <h3 className="font-semibold">{unit.reference}</h3>
                <p className="whitespace-pre-wrap break-words leading-relaxed">{unit.body}</p>
              </article>
            ))}
        </>
      )}
    </section>
  );
}
