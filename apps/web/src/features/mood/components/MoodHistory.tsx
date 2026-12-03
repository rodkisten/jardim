import { Button } from '@rodkisten/girassol/react';
import { moods, moodDB, type MoodEntry, useMoodEntries } from '../../../utils/mood-db';
import { emojis } from '../lib/constants';
import type { useMoodEditor } from '../hooks/useMoodEditor';
import { exportMoodData } from '../lib/export';
export function MoodHistory({ entries, visible, loading, error, state }: Pick<ReturnType<typeof useMoodEntries>, 'entries' | 'loading' | 'error'> & { visible: MoodEntry[]; state: ReturnType<typeof useMoodEditor> }) {
  const { edit, setMessage } = state;
  return (
            <section className="space-y-3">
              <h2 className="jardim-editorial text-xl">Histórico</h2>
              {loading ? (
                <p>Carregando…</p>
              ) : error ? (
                <p role="alert">{error}</p>
              ) : !visible.length ? (
                <p className="text-sm text-muted-foreground">Nenhum registro neste período.</p>
              ) : (
                visible.map((e) => (
                  <article
                    key={e.id}
                    className="space-y-2 rounded-xl border border-border bg-card p-3"
                  >
                    <div className="flex justify-between">
                      <strong>
                        {emojis[e.mood - 1]} {moods[e.mood - 1]}
                      </strong>
                      <span className="text-xs">
                        {new Date(e.createdAt).toLocaleString('pt-BR')}
                      </span>
                    </div>
                    <p className="text-xs">
                      Energia {e.energy}/5 · Ansiedade {e.anxiety}/5{' '}
                      {e.sleep !== null ? ' · Sono ' + e.sleep + 'h' : ''}
                    </p>
                    <p className="text-xs">{e.feelings.join(' · ')}</p>
                    <p className="whitespace-pre-wrap break-words text-sm">{e.note}</p>
                    <div className="flex gap-2">
                      <Button type="button" size="sm" variant="outline" onClick={() => edit(e)}>
                        Editar
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          if (confirm('Excluir este registro local?'))
                            void moodDB.entries
                              .delete(e.id)
                              .catch(() => setMessage('Não foi possível excluir.'));
                        }}
                      >
                        Excluir
                      </Button>
                    </div>
                  </article>
                ))
              )}
              <Button
                type="button"
                variant="outline"
                disabled={!entries.length}
                onClick={() => exportMoodData(entries)}
              >
                Exportar registros JSON
              </Button>
            </section>
  );
}
