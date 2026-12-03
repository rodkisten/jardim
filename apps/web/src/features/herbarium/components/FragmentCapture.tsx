import { Button, Input } from '@rodkisten/girassol/react';
import { Heart, Check } from 'lucide-react';
import { kinds } from '../lib/kinds';
import type { useHerbarium } from '../hooks/useHerbarium';
export function FragmentCapture({ model }: { model: ReturnType<typeof useHerbarium> }) {
 const { kind, setKind, fragment, setFragment, author, setAuthor, source, setSource, tags, setTags, favorite, setFavorite, save } = model;
 return (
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
 );
}
