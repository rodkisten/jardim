import { useInfiniteQuery } from '@tanstack/react-query';
import { Button } from '@rodkisten/girassol/react';

type ReadingUnit = { id: number; reference: string; ordinal: number; body: string };
export function ScriptoriumReader({ edition }: { edition: string }) {
  const query = useInfiniteQuery({
    queryKey: ['scriptorium', 'units', edition],
    initialPageParam: -1,
    queryFn: async ({ signal, pageParam }): Promise<ReadingUnit[]> => {
      const response = await fetch('/faith/scriptorium/units?' + new URLSearchParams({
        edition, after: String(pageParam),
      }), { signal, credentials: 'same-origin' });
      if (!response.ok) throw new Error('Leitura indisponível');
      return (await response.json()).items;
    },
    getNextPageParam: page => page.length === 100 ? page.at(-1)?.ordinal : undefined,
  });
  if (query.isPending) return <p role="status">Abrindo obra…</p>;
  if (query.isError && !query.data) return <Button onClick={() => void query.refetch()}>Tentar novamente</Button>;
  const units = query.data?.pages.flat() ?? [];
  return <section aria-label="Leitor" className="space-y-5">
    {!units.length && <p className="text-muted-foreground">Esta edição ainda não contém texto.</p>}
    {units.map(unit => <article key={unit.id} className="space-y-1">
      <h3 className="text-xs font-semibold text-muted-foreground">{unit.reference}</h3>
      <p className="whitespace-pre-wrap break-words font-serif text-lg leading-relaxed">{unit.body}</p>
    </article>)}
    {query.hasNextPage && <Button variant="outline" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
      {query.isFetchingNextPage ? 'Carregando…' : 'Continuar leitura'}
    </Button>}
    {query.isFetchNextPageError && <p role="alert">Não foi possível carregar a próxima página.</p>}
  </section>;
}
