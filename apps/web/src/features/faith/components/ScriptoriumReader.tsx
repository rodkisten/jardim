import { AnnotatedUnit, useScriptoriumAnnotations } from './ScriptoriumAnnotations';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Button } from '@rodkisten/girassol/react';

type ReadingUnit = { id: number; reference: string; ordinal: number; body: string };
export function ScriptoriumReader({ edition }: { edition: string }) {
  const annotations = useScriptoriumAnnotations(edition);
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
    {annotations.query.isError && <Button variant="outline" onClick={() => void annotations.query.refetch()}>Recarregar anotações</Button>}
    {annotations.mutation.isError && <p role="alert">Não foi possível salvar a anotação.</p>}
    {units.map(unit => <AnnotatedUnit key={unit.id} unit={unit} state={annotations} />)}
    {query.hasNextPage && <Button variant="outline" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
      {query.isFetchingNextPage ? 'Carregando…' : 'Continuar leitura'}
    </Button>}
    {query.isFetchNextPageError && <p role="alert">Não foi possível carregar a próxima página.</p>}
  </section>;
}
