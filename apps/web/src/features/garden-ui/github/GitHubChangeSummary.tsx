interface GitHubChangeSummaryProps {
  files?: number;
  additions?: number;
  deletions?: number;
  compact?: boolean;
}

const formatter = new Intl.NumberFormat("pt-BR");

export function GitHubChangeSummary({
  files,
  additions = 0,
  deletions = 0,
  compact = false,
}: GitHubChangeSummaryProps) {
  if (files == null) return null;

  const total = additions + deletions;

  const segments = total ? Math.round((additions / total) * 20) : 0;

  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
        <span className="text-muted-foreground">
          {formatter.format(files)} arquivos
        </span>

        <span className="font-medium text-green-500">
          +{formatter.format(additions)}
        </span>

        <span className="font-medium text-red-500">
          -{formatter.format(deletions)}
        </span>
      </div>
    );
  }

  return (
    <section className="space-y-3 rounded-xl border border-border bg-muted/20 p-3">
      <div className="grid grid-cols-3 divide-x divide-border">
        <div className="space-y-1 pr-3">
          <p className="text-[11px] text-muted-foreground">Arquivos</p>
          <p className="text-xl font-semibold tabular-nums">
            {formatter.format(files)}
          </p>
        </div>

        <div className="space-y-1 px-3">
          <p className="text-[11px] text-muted-foreground">Adições</p>
          <p className="text-xl font-semibold tabular-nums text-green-500">
            +{formatter.format(additions)}
          </p>
        </div>

        <div className="space-y-1 pl-3">
          <p className="text-[11px] text-muted-foreground">Remoções</p>
          <p className="text-xl font-semibold tabular-nums text-red-500">
            -{formatter.format(deletions)}
          </p>
        </div>
      </div>

      <div
        aria-hidden="true"
        className="flex h-1.5 gap-0.5 overflow-hidden rounded-full"
      >
        {Array.from({ length: 20 }, (_, index) => (
          <span
            key={index}
            className={
              !total
                ? "flex-1 bg-muted"
                : index < segments
                  ? "flex-1 bg-green-500"
                  : "flex-1 bg-red-500"
            }
          />
        ))}
      </div>
    </section>
  );
}
