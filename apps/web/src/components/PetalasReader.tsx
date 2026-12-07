import { useEffect, useState, type ReactNode, type CSSProperties } from 'react';
import { Popover } from 'radix-ui';
import { useNavigate, useSearch } from '@tanstack/react-router';
import {
  readerDb,
  readerDefaults,
  normalizeReader,
  type ReaderPreferences,
} from '../utils/reader-preferences';
import './petalas-reader.css';

export function PetalasReader({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  const [prefs, setPrefs] = useState(readerDefaults);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const { reader } = useSearch({ from: '/memories/$id' });
  const navigate = useNavigate({ from: '/memories/$id' });
  useEffect(() => {
    let active = true;
    readerDb.preferences
      .get('default')
      .then((value) => {
        if (active) {
          setPrefs(normalizeReader(value));
          setReady(true);
        }
      })
      .catch(() => {
        if (active) {
          setError(true);
          setReady(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);
  function update(patch: Partial<ReaderPreferences>) {
    const next = normalizeReader({ ...prefs, ...patch });
    setPrefs(next);
    void readerDb.preferences.put({ id: 'default', ...next }).catch(() => setError(true));
  }
  return (
    <section className="petalas-reader-wrap">
      <div className="flex items-center justify-end gap-1 border-b border-border/50 pb-1">
        <button
          type="button"
          className="min-h-10 rounded-lg px-2 text-xs text-muted-foreground hover:bg-muted"
          aria-pressed={reader === 'focus'}
          onClick={() =>
            void navigate({
              search: (old) => ({ ...old, reader: reader === 'focus' ? undefined : 'focus' }),
            })
          }
        >
          {reader === 'focus' ? 'Sair do foco' : 'Modo foco'}
        </button>
        <Popover.Root
          open={reader === 'settings'}
          onOpenChange={(open) =>
            void navigate({
              search: (old) => ({ ...old, reader: open ? 'settings' : undefined }),
              replace: true,
            })
          }
        >
          <Popover.Trigger asChild>
            <button
              type="button"
              aria-label="Aparência da leitura"
              className="min-h-10 min-w-10 rounded-lg text-sm font-semibold text-muted-foreground hover:bg-muted"
            >
              Aa
            </button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              align="end"
              sideOffset={8}
              collisionPadding={12}
              className="petalas-settings z-50 w-[min(320px,calc(100vw-24px))] space-y-4 rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-xl"
            >
              <h2 className="jardim-editorial text-xl">Aparência da leitura</h2>
              <fieldset disabled={!ready} className="space-y-4">
                <label className="block text-sm">
                  Fonte
                  <select
                    className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-2 text-base"
                    value={prefs.font}
                    onChange={(e) => update({ font: e.target.value as ReaderPreferences['font'] })}
                  >
                    <option value="editorial">Fraunces</option>
                    <option value="sans">Inter</option>
                    <option value="literary">Literária</option>
                    <option value="mono">Monoespaçada</option>
                  </select>
                </label>
                <label className="block text-sm">
                  Tamanho · {prefs.size}px
                  <input
                    className="block w-full accent-primary"
                    type="range"
                    min="14"
                    max="30"
                    value={prefs.size}
                    onChange={(e) => update({ size: Number(e.target.value) })}
                  />
                </label>
                <label className="block text-sm">
                  Entrelinha · {prefs.leading.toFixed(1)}
                  <input
                    className="block w-full accent-primary"
                    type="range"
                    min="1.2"
                    max="2.4"
                    step=".1"
                    value={prefs.leading}
                    onChange={(e) => update({ leading: Number(e.target.value) })}
                  />
                </label>
                <fieldset>
                  <legend className="mb-2 text-sm">Papel</legend>
                  <div className="grid grid-cols-3 gap-2">
                    {(['system', 'graphite', 'sepia', 'ivory', 'oled'] as const).map((paper, i) => (
                      <button
                        key={paper}
                        type="button"
                        data-paper={paper}
                        aria-pressed={prefs.paper === paper}
                        className="petalas-paper min-h-11 rounded-lg border p-2 text-xs"
                        onClick={() => update({ paper })}
                      >
                        {['Sistema', 'Grafite', 'Sépia', 'Marfim', 'OLED'][i]}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <button
                  type="button"
                  className="min-h-11 w-full rounded-lg border border-border text-sm"
                  onClick={() => update(readerDefaults)}
                >
                  Restaurar padrão
                </button>
              </fieldset>
              {error && (
                <p role="status" className="text-xs">
                  Preferências locais indisponíveis; alterações podem não persistir.
                </p>
              )}
              <Popover.Close className="min-h-11 w-full rounded-lg bg-primary text-primary-foreground text-sm">
                Concluir
              </Popover.Close>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
        {actions}
      </div>
      <div
        className="petalas-reader petalas-paper"
        data-paper={prefs.paper}
        data-font={prefs.font}
        data-focus={reader === 'focus'}
        style={
          { '--reader-size': prefs.size + 'px', '--reader-leading': prefs.leading } as CSSProperties
        }
      >
        {children}
      </div>
    </section>
  );
}
