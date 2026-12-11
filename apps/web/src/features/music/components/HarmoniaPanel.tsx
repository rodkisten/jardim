import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { Button } from '../../../components/ui/button';
import { musicDB, type LocalListening } from '../../../utils/music-insights-local';
import { culturalRegistry } from '../../../utils/cultural-registry';
import {
  acousticCoverage,
  buildHarmoniaCatalog,
  filterHarmonia,
} from '../../../utils/harmonia-catalog';
import { acousticDimensions, acousticLabels } from '../../../utils/harmonia-features';
import { acousticNeighbors } from '../../../utils/harmonia-similarity';
import { HarmoniaFilters } from './HarmoniaFilters';
import { HarmoniaImport } from './HarmoniaImport';
import { HarmoniaEnrichment } from './HarmoniaEnrichment';
import { HarmoniaTrackProfile } from './HarmoniaTrackProfile';

export function HarmoniaPanel({ rows }: { rows: readonly LocalListening[] }) {
  const search = useSearch({ from: '/insights' });
  const navigate = useNavigate({ from: '/insights' });
  const stored = useLiveQuery(
    async () =>
      (await musicDB.acousticFeatures.toArray()).map(({ id: _id, ...feature }) => feature),
    [],
  );
  const works = useLiveQuery(() => culturalRegistry.works.toArray(), []);
  const catalog = useMemo(
    () => buildHarmoniaCatalog(rows, stored ?? [], works ?? []),
    [rows, stored, works],
  );
  const coverage = useMemo(() => acousticCoverage(catalog), [catalog]);
  const matches = useMemo(
    () =>
      filterHarmonia(catalog, {
        query: search.hq,
        minBpm: search.hmin,
        maxBpm: search.hmax,
        minEnergy: search.henergy,
        coverage: search.hcoverage,
      }),
    [catalog, search.hq, search.hmin, search.hmax, search.henergy, search.hcoverage],
  );
  const invalid =
    search.hmin !== undefined && search.hmax !== undefined && search.hmin > search.hmax;
  const anchor = search.htrack
    ? catalog.find((track) => track.id === search.htrack)
    : matches[0];
  const neighbors = useMemo(
    () => (anchor ? acousticNeighbors(anchor, matches) : []),
    [anchor, matches],
  );
  const limit = search.hlimit ?? 30;
  const update = (patch: Partial<typeof search>) =>
    void navigate({ search: (old) => ({ ...old, ...patch, tab: 'music' as const }) });
  return (
    <section className="space-y-4 border-t border-border pt-4" aria-label="Harmonia">
      <header>
        <h3 className="jardim-editorial text-xl">Harmonia</h3>
        <p className="text-xs text-muted-foreground">
          Catálogo acústico local, construído com seu histórico existente. Valência musical não é
          seu humor pessoal.
        </p>
      </header>
      <div className="grid grid-cols-3 gap-2">
        {[
          [coverage.total, 'Faixas'],
          [coverage.enriched, 'Com atributos'],
          [coverage.total - coverage.enriched, 'Sem atributos'],
        ].map(([value, label]) => (
          <div key={label} className="min-w-0 rounded-lg border border-border p-2">
            <strong className="text-lg tabular-nums">{value}</strong>
            <p className="text-xs text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>
      <details className="rounded-lg border border-border p-3">
        <summary className="text-sm font-medium">Cobertura por atributo</summary>
        {acousticDimensions.map((dimension) => (
          <div key={dimension} className="mt-2 space-y-1">
            <div className="flex justify-between gap-2 text-xs">
              <span>{acousticLabels[dimension]}</span>
              <span className="tabular-nums">
                {coverage.counts[dimension]}/{coverage.total}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary"
                style={{
                  width:
                    (coverage.total ? (coverage.counts[dimension] / coverage.total) * 100 : 0) +
                    '%',
                }}
              />
            </div>
          </div>
        ))}
      </details>
      <details className="rounded-lg border border-border p-3">
        <summary className="cursor-pointer text-sm font-medium">Filtros acústicos</summary>
        <div className="mt-3"><HarmoniaFilters /></div>
      </details>
      {search.htrack && !anchor && <p role="status" className="text-sm text-muted-foreground">A faixa selecionada não está disponível no catálogo.</p>}
      {invalid ? (
        <p role="alert" className="text-sm">
          O BPM mínimo deve ser menor ou igual ao máximo.
        </p>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">{matches.length} faixas encontradas</p>
          <div className="max-h-64 space-y-1 overflow-auto rounded-lg border border-border p-2">
            {matches.slice(0, limit).map((track) => (
              <button
                type="button"
                key={track.id}
                aria-pressed={anchor?.id === track.id}
                className="flex w-full items-center justify-between gap-2 rounded-md p-2 text-left text-sm hover:bg-muted aria-pressed:bg-muted"
                onClick={() => update({ htrack: track.id })}
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{track.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {track.artist}
                  </span>
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {track.plays} escutas
                </span>
              </button>
            ))}
            {!matches.length && (
              <p className="p-2 text-sm text-muted-foreground">Nenhuma faixa correspondente.</p>
            )}
          </div>
          {matches.length > limit && limit < 3000 && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => update({ hlimit: Math.min(3000, limit + 30) })}
            >
              Mostrar mais faixas
            </Button>
          )}
          {anchor && (
            <>
              <HarmoniaTrackProfile key={anchor.id} track={anchor} />
              <div className="space-y-2">
                <h4 className="font-medium">Proximidade de atributos</h4>
                <p className="text-xs text-muted-foreground">
                  No catálogo filtrado, compara pelo menos três atributos medidos pela mesma fonte,
                  método e versão. Não substitui análise sonora e não usa dados ausentes.
                </p>
                {neighbors.map((match) => (
                  <article
                    key={match.track.id}
                    className="space-y-1 rounded-lg border border-border p-3"
                  >
                    <button
                      type="button"
                      className="text-left font-medium hover:underline"
                      onClick={() => update({ htrack: match.track.id })}
                    >
                      {match.track.title} · {match.track.artist}
                    </button>
                    <p className="text-xs tabular-nums">
                      {Math.round(match.score * 100)}% de proximidade · {match.evidence.length}/8
                      atributos comparáveis
                    </p>
                    {match.evidence.map((item) => (
                      <p key={item.dimension} className="text-xs text-muted-foreground">
                        {acousticLabels[item.dimension]}: {item.left.toLocaleString('pt-BR')} /{' '}
                        {item.right.toLocaleString('pt-BR')} · {item.provider} / {item.model}
                      </p>
                    ))}
                  </article>
                ))}
                {!neighbors.length && (
                  <p className="text-sm text-muted-foreground">
                    Sem evidência acústica comparável suficiente.
                  </p>
                )}
              </div>
            </>
          )}
        </>
      )}
      <details className="rounded-lg border border-border p-3">
        <summary className="cursor-pointer text-sm font-medium">Gerenciar dados acústicos</summary>
        <div className="mt-3 space-y-4">
          <HarmoniaEnrichment rows={rows} />
          <HarmoniaImport features={stored ?? []} />
        </div>
      </details>
    </section>
  );
}
