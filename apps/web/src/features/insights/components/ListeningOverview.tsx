import { Button } from '@rodkisten/girassol/react';
import type { useListeningSummary } from '../hooks/useListeningSummary';
export function ListeningOverview({ summary, setTab }: { summary: ReturnType<typeof useListeningSummary>['summary']; setTab: (value: 'overview' | 'music') => void }) { return (
        <>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: 'Escutas', value: summary.total },
              { label: 'Músicas', value: summary.tracks },
              { label: 'Artistas', value: summary.artists },
              { label: 'Minutos conhecidos', value: Math.round(summary.ms / 60000) },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-border bg-card p-4">
                <p className="text-xs text-muted-foreground">{item.label}</p>
                <strong className="text-2xl tabular-nums">{item.value}</strong>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            Duração disponível em {summary.known}/{summary.total} escutas.
          </p>
          {!summary.total ? (
            <section className="rounded-xl border border-border p-4 space-y-2">
              <p>Seu histórico musical ainda está vazio.</p>
              <Button onClick={() => setTab('music')}>Registrar ou importar escutas</Button>
            </section>
          ) : (
            <>
              {[
                { label: 'Artistas mais ouvidos', items: summary.topArtists },
                { label: 'Músicas mais ouvidas', items: summary.topTracks },
              ].map((group) => (
                <section
                  key={group.label}
                  className="rounded-xl border border-border bg-card p-4 space-y-3"
                >
                  <h2 className="jardim-editorial text-xl">{group.label}</h2>
                  {group.items.map(([id, item], i) => (
                    <div key={id} className="flex items-center gap-3 text-sm">
                      <span className="text-muted-foreground">{i + 1}</span>
                      <span className="flex-1 break-words">{item.name}</span>
                      <strong>{item.count}</strong>
                    </div>
                  ))}
                </section>
              ))}
              <section className="rounded-xl border border-border bg-card p-4 space-y-2">
                <h2 className="jardim-editorial text-xl">Últimos 30 dias com escutas</h2>
                {summary.days.map(([day, count]) => (
                  <div key={day} className="flex items-center gap-2 text-xs">
                    <span>{day}</span>
                    <div className="flex-1 rounded-full bg-muted h-2">
                      <div
                        className="rounded-full bg-primary h-2"
                        style={{
                          width:
                            (100 * count) / Math.max(1, ...summary.days.map((d) => d[1])) + '%',
                        }}
                      />
                    </div>
                    <span>{count}</span>
                  </div>
                ))}
                <p className="text-xs text-muted-foreground">
                  Datas importadas podem estar em UTC.
                </p>
              </section>
            </>
          )}
        </>
); }
