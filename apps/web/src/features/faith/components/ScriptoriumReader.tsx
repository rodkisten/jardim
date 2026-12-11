import { ScriptoriumOriginalPages } from './ScriptoriumOriginalPages';
import { useState } from 'react';
import { ScriptoriumOutline } from './ScriptoriumOutline';
import { AnnotatedUnit, useScriptoriumAnnotations } from './ScriptoriumAnnotations';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Button } from '@rodkisten/girassol/react';

type ReadingUnit = { id: number; reference: string; ordinal: number; body: string };
export function ScriptoriumReader({ edition, title, label }: { edition: string; title?: string; label?: string }) {
  const [immersive, setImmersive] = useState(false);
  const [cursor, setCursor] = useState(-1);
  const annotations = useScriptoriumAnnotations(edition);
  const query = useInfiniteQuery({
    queryKey: ['scriptorium', 'units', edition, cursor],
    initialPageParam: cursor,
    queryFn: async ({ signal, pageParam }): Promise<ReadingUnit[]> => {
      const response = await fetch(
        '/faith/scriptorium/units?' +
          new URLSearchParams({
            edition,
            after: String(pageParam),
          }),
        { signal, credentials: 'same-origin' },
      );
      if (!response.ok) throw new Error('Leitura indisponível');
      return (await response.json()).items;
    },
    getNextPageParam: (page) => (page.length === 100 ? page.at(-1)?.ordinal : undefined),
  });
  if (query.isPending) return <p role="status">Abrindo obra…</p>;
  if (query.isError && !query.data)
    return <Button onClick={() => void query.refetch()}>Tentar novamente</Button>;
  const units = query.data?.pages.flat() ?? [];
  return (
    <section aria-label="Leitor" className="mx-auto max-w-prose space-y-3 pb-28">
      <header className="sticky top-0 z-10 space-y-1 border-b border-border bg-background py-3">
        <p className="text-xs text-muted-foreground">{label}</p>
        <div className="flex items-center justify-between gap-2">
          <h2 className="jardim-editorial text-xl">{title ?? 'Leitura'}</h2>
          <Button variant="ghost" aria-pressed={immersive} onClick={() => setImmersive(!immersive)}>{immersive ? 'Ferramentas' : 'Só texto'}</Button>
        </div>
        <p className="text-xs text-muted-foreground">{units.length} unidades carregadas{query.hasNextPage ? ' · mais disponíveis' : ''}</p>
      </header>
      {!units.length && (
        <div className="space-y-3">
          <p className="text-muted-foreground">
            Texto ainda não indexado. Consulte o documento original.
          </p>
          <a
            className="inline-flex rounded-lg border border-border px-4 py-2"
            href={'/faith/scriptorium/original?' + new URLSearchParams({ edition })}
            target="_blank"
            rel="noopener noreferrer"
          >
            Consultar original
          </a>
        </div>
      )}
      {annotations.query.isError && (
        <Button variant="outline" onClick={() => void annotations.query.refetch()}>
          Recarregar anotações
        </Button>
      )}
      {annotations.mutation.isError && <p role="alert">Não foi possível salvar a anotação.</p>}
      {!immersive && <ScriptoriumOriginalPages edition={edition} />}
      {!immersive && <ScriptoriumOutline edition={edition} onChoose={ordinal => setCursor(ordinal - 1)} />}
      {cursor !== -1 && <Button variant="outline" onClick={() => setCursor(-1)}>Voltar ao início</Button>}
      {units.map((unit) => (
        <div key={unit.id} id={'scriptorium-unit-' + unit.id} className="scroll-mt-24">
          <AnnotatedUnit unit={unit} state={annotations} immersive={immersive} />
        </div>
      ))}
      {query.hasNextPage && (
        <Button
          variant="outline"
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          {query.isFetchingNextPage ? 'Carregando…' : 'Continuar leitura'}
        </Button>
      )}
      {query.isFetchNextPageError && (
        <p role="alert">Não foi possível carregar a próxima página.</p>
      )}
    </section>
  );
}
