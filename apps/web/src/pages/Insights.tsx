import { useMemo } from 'react';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { Button } from '@rodkisten/girassol/react';
import { MusicInsights } from '../components/MusicInsights';
import { musicDB } from '../utils/music-insights-local';
import { filterListening } from '../utils/insights';

export function Insights() {
  const rows = useLiveQuery(() => musicDB.listening.toArray(), []);
  const { tab = 'overview' } = useSearch({ from: '/insights' });
  const navigate = useNavigate({ from: '/insights' });
  const setTab = (value: 'overview' | 'music') =>
    void navigate({ search: { tab: value === 'music' ? value : undefined } });
  const summary = useMemo(() => {
    const events = filterListening(rows ?? []);
    const tracks = new Map<string, { name: string; count: number }>(),
      artists = new Map<string, { name: string; count: number }>(),
      days = new Map<string, number>();
    let ms = 0,
      known = 0;
    for (const row of rows ?? []) {
      if (row.source === 'reference') continue;
      const t = tracks.get(row.trackId);
      tracks.set(row.trackId, { name: row.title + ' · ' + row.artist, count: (t?.count ?? 0) + 1 });
      for (const id of new Set(row.artistIds)) {
        artists.set(id, { name: row.artist, count: (artists.get(id)?.count ?? 0) + 1 });
      }
      days.set(row.localDate, (days.get(row.localDate) ?? 0) + 1);
      if (row.playedMs !== undefined) {
        ms += row.playedMs;
        known++;
      }
    }
    const rank = (map: Map<string, { name: string; count: number }>) =>
      [...map.entries()]
        .sort((a, b) => b[1].count - a[1].count || a[1].name.localeCompare(b[1].name))
        .slice(0, 10);
    return {
      total: events.length,
      tracks: tracks.size,
      artists: artists.size,
      ms,
      known,
      topTracks: rank(tracks),
      topArtists: rank(artists),
      days: [...days.entries()]
        .sort((a, b) => b[0].localeCompare(a[0]))
        .slice(0, 30)
        .reverse(),
    };
  }, [rows]);
  return (
    <div className="space-y-4">
      <section className="jardim-section-hero" data-tone="interior">
        <p className="jardim-eyebrow">Jardim Insights</p>
        <h1 className="jardim-editorial text-3xl">Os padrões da sua vida.</h1>
        <p className="text-sm">
          Explore o que você ouve e os contextos que acompanham suas escutas.
        </p>
      </section>
      <div className="flex gap-2" aria-label="Seções de Insights">
        <Button
          type="button"
          variant={tab === 'overview' ? 'default' : 'outline'}
          onClick={() => setTab('overview')}
        >
          Visão geral
        </Button>
        <Button
          type="button"
          variant={tab === 'music' ? 'default' : 'outline'}
          onClick={() => setTab('music')}
        >
          Música
        </Button>
      </div>
      {tab === 'music' ? (
        <MusicInsights />
      ) : rows === undefined ? (
        <p role="status">Carregando histórico local…</p>
      ) : (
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
      )}
      <p className="text-xs text-muted-foreground">
        Dados neste navegador. Desativar o módulo não apaga o histórico. Sem sincronização com Neon.
      </p>
    </div>
  );
}
