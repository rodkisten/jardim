import { Input } from '@rodkisten/girassol/react';
import { Link } from '@tanstack/react-router';
import { Quote } from 'lucide-react';
import { SurfaceLoading } from '../../../components/SurfaceState';
import { kinds } from '../lib/kinds';
import type { useHerbarium } from '../hooks/useHerbarium';
export function FragmentCollection({ model }: { model: ReturnType<typeof useHerbarium> }) {
 const { state, all, visible, query, setQuery, filter, setFilter, onlyFavorites, setOnlyFavorites } = model;
 return (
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
 );
}
