import { Button } from "../../../components/ui/button";

interface GitHubFilesFeedbackProps {
  error: string | null | undefined;
  loading: boolean;
  hasMore: boolean;
  query: string;
  retry: () => void;
  loadMore: () => void;
}

export function GitHubFilesFeedback({
  error,
  loading,
  hasMore,
  query,
  retry,
  loadMore,
}: GitHubFilesFeedbackProps) {
  return (
    <>
      {error && (
        <div role="alert" className="space-y-2 text-xs">
          <p>{error}</p>
          <Button variant="outline" onClick={retry}>
            Tentar novamente
          </Button>
        </div>
      )}

      {loading && (
        <p role="status" className="px-2 py-3 text-xs text-muted-foreground">
          Carregando arquivos…
        </p>
      )}

      {hasMore && !loading && !error && (
        <Button
          type="button"
          variant="outline"
          onClick={loadMore}
          className="min-h-11 w-full"
        >
          Carregar mais arquivos
        </Button>
      )}

      {hasMore && query && (
        <p className="px-1 text-xs text-muted-foreground">
          A busca considera os arquivos já carregados.
        </p>
      )}
    </>
  );
}
