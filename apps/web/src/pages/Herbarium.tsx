import { SurfaceLoading } from '../components/SurfaceState';
import { SurfacePanels } from '../components/SurfacePanels';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button, Input } from '@rodkisten/girassol/react';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { db } from '../utils/db';
import { useMemories } from '../hooks/useMemories';
import { BookMarked, Quote, Heart, Check } from 'lucide-react';
const kinds = ['citação', 'versículo', 'poema', 'livro', 'pensamento'] as const;
export function Herbarium() {
  const state = useMemories();
  const [kind, setKind] = useState<string>(kinds[0]),
    [fragment, setFragment] = useState(''),
    [author, setAuthor] = useState(''),
    [source, setSource] = useState(''),
    [tags, setTags] = useState(''),
    [favorite, setFavorite] = useState(false);
  const {
    q: query = '',
    kind: filter = '',
    favorites: onlyFavorites = false,
  } = useSearch({ from: '/herbarium' });
  const navigate = useNavigate({ from: '/herbarium' });
  const setQuery = (q: string) =>
    void navigate({ search: (old) => ({ ...old, q: q || undefined }), replace: true });
  const setFilter = (kind: string) =>
    void navigate({ search: (old) => ({ ...old, kind: kind || undefined }) });
  const setOnlyFavorites = (value: boolean | ((old: boolean) => boolean)) =>
    void navigate({
      search: (old) => ({
        ...old,
        favorites: (typeof value === 'function' ? value(!!old.favorites) : value) || undefined,
      }),
    });
  const save = useMutation({
    mutationFn: async () => {
      if (!fragment.trim()) throw Error('Informe um fragmento.');
      const title = fragment.trim().replace(/\s+/g, ' ').slice(0, 120);
      const body = [
        fragment.trim(),
        author.trim() ? 'Autoria: ' + author.trim() : '',
        source.trim() ? 'Fonte: ' + source.trim() : '',
      ]
        .filter(Boolean)
        .join('\n\n');
      await db.plant({
        title,
        body,
        tags: [
          ...new Set([
            'herbário',
            kind,
            ...(favorite ? ['favorito'] : []),
            ...tags
              .split(',')
              .map((t) => t.trim().toLowerCase())
              .filter(Boolean)
              .slice(0, 10),
          ]),
        ],
      });
    },
    onSuccess: () => {
      setFragment('');
      setAuthor('');
      setSource('');
      setTags('');
      setFavorite(false);
    },
  });
  const all = state.memories.filter((m) => m.tags.includes('herbário'));
  const normalized = query.trim().toLocaleLowerCase('pt-BR');
  const visible = all.filter(
    (m) =>
      (!filter || m.tags.includes(filter)) &&
      (!onlyFavorites || m.tags.includes('favorito')) &&
      (!normalized ||
        [m.title, m.body, ...m.tags].join(' ').toLocaleLowerCase('pt-BR').includes(normalized)),
  );
  return (
    <div className="space-y-5">
      <section className="jardim-section-hero" data-tone="faith">
        <BookMarked className="size-7" />
        <p className="jardim-eyebrow">Herbário</p>
        <h1 className="jardim-editorial text-3xl">Palavras que criam raízes.</h1>
        <p className="text-sm">Uma coleção de fragmentos que você escolheu guardar.</p>
      </section>
      <SurfacePanels
        surface="herbarium"
        labels={{ capture: 'Novo fragmento', collection: 'Coleção' }}
        panels={{
          capture: (
            <form
              className="space-y-3 rounded-2xl border border-border bg-card p-4"
              onSubmit={(e) => {
                e.preventDefault();
                save.mutate();
              }}
            >
              <h2 className="jardim-editorial text-xl">Novo fragmento</h2>
              <label className="block text-sm">
                Categoria
                <select
                  className="mt-1 block w-full rounded-lg border border-border bg-background p-2 text-base"
                  value={kind}
                  onChange={(e) => setKind(e.target.value)}
                >
                  {kinds.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              <textarea
                required
                aria-label="Fragmento"
                placeholder="Escreva ou cole um trecho…"
                maxLength={12000}
                rows={5}
                className="w-full rounded-xl border border-border bg-background p-3 text-base"
                value={fragment}
                onChange={(e) => setFragment(e.target.value)}
              />
              <Input
                aria-label="Autoria"
                placeholder="Autoria (opcional)"
                maxLength={160}
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
              />
              <Input
                aria-label="Fonte"
                placeholder="Livro, referência ou URL"
                maxLength={500}
                value={source}
                onChange={(e) => setSource(e.target.value)}
              />
              <Input
                aria-label="Tags"
                placeholder="Tags separadas por vírgulas"
                maxLength={300}
                value={tags}
                onChange={(e) => setTags(e.target.value)}
              />
              <button
                type="button"
                aria-pressed={favorite}
                onClick={() => setFavorite((value) => !value)}
                className="jardim-favorite flex items-center gap-2 rounded-lg p-2 text-sm"
              >
                <span className="jardim-favorite-icon">
                  <Heart aria-hidden="true" className="size-5" />
                </span>
                Marcar como favorito
              </button>
              <Button disabled={!fragment.trim() || save.isPending}>
                {save.isPending ? 'Guardando…' : 'Guardar fragmento'}
              </Button>
              {save.isError && <p role="alert">{save.error.message}</p>}
              {save.isSuccess && (
                <p
                  role="status"
                  className="jardim-motion-reveal flex items-center gap-2 text-sm text-primary"
                >
                  <Check aria-hidden="true" className="size-4" />
                  Fragmento guardado.
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                Fragmentos são memórias do Jardim e seguem suas configurações de sincronização.
              </p>
            </form>
          ),
          collection: (
            <section className="space-y-3">
              <h2 className="jardim-editorial text-xl">Sua coleção · {all.length}</h2>
              <Input
                aria-label="Buscar fragmentos"
                placeholder="Buscar palavras, autores ou fontes"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <div className="flex flex-wrap gap-2">
                {['', ...kinds].map((k) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={filter === k}
                    onClick={() => setFilter(k)}
                    className="jardim-filter"
                  >
                    {k || 'Todos'}
                  </button>
                ))}
                <button
                  type="button"
                  aria-pressed={onlyFavorites}
                  className="jardim-filter"
                  onClick={() => setOnlyFavorites((v) => !v)}
                >
                  Favoritos
                </button>
              </div>
              {state.loading ? (
                <SurfaceLoading label="Carregando fragmentos" compact />
              ) : state.error ? (
                <p role="alert">{state.error}</p>
              ) : !visible.length ? (
                <p className="text-sm text-muted-foreground">Nenhum fragmento encontrado.</p>
              ) : (
                visible.map((m) => (
                  <article
                    key={m.id}
                    className="space-y-3 rounded-2xl border border-border bg-card p-4"
                  >
                    <Quote className="size-6 text-primary" />
                    <p className="jardim-editorial whitespace-pre-wrap break-words text-lg">
                      {m.body}
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {m.tags
                        .filter((t) => t !== 'herbário')
                        .map((t) => (
                          <span key={t} className="rounded-full bg-muted px-2 py-1 text-xs">
                            {t}
                          </span>
                        ))}
                    </div>
                    <Link to="/memories/$id" params={{ id: m.id }} className="text-xs text-primary">
                      Abrir memória
                    </Link>
                  </article>
                ))
              )}
            </section>
          ),
        }}
      />
    </div>
  );
}
