import { Button, Card, CardContent, Input } from '@rodkisten/girassol/react';
import type { useIntegrations } from '../hooks/useIntegrations';
export function CultureIntegration({ state }: { state: ReturnType<typeof useIntegrations> }) {
 const { q, setQ, title, setTitle, kind, setKind, setSelected, status, search, culture } = state;
 return (
      <Card>
        <CardContent className="space-y-3">
          <h2 className="font-semibold">Filmes e séries</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              search.mutate();
            }}
            className="flex gap-2"
          >
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              required
              minLength={2}
              maxLength={100}
              placeholder="Buscar no TMDB"
            />
            <Button disabled={search.isPending || !status.data?.tmdb.configured}>Buscar</Button>
          </form>
          {search.data?.results.map((item) => (
            <button
              key={item.type + item.id}
              className="block text-left text-sm"
              onClick={() => {
                setSelected(item);
                setTitle(item.title.slice(0, 140));
                setKind(item.type === 'movie' ? 'filme' : 'série');
              }}
            >
              {item.title} · {item.year}
            </button>
          ))}
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              culture.mutate();
            }}
          >
            <Input
              required
              maxLength={140}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setSelected(null);
              }}
              placeholder="Título"
            />
            <select
              aria-label="Tipo"
              value={kind}
              onChange={(e) => {
                setKind(e.target.value);
                setSelected(null);
              }}
              className="w-full rounded border border-border bg-background p-2"
            >
              <option>filme</option>
              <option>série</option>
            </select>
            <Button disabled={culture.isPending}>Guardar registro</Button>
          </form>
          <p className="text-xs">
            Dados do{' '}
            <a href="https://www.themoviedb.org" className="underline">
              TMDB
            </a>
            , sem endosso ou certificação.
          </p>
        </CardContent>
      </Card>
 );
}
