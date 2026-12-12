const labels: Record<string, string> = {
  tests: "Testes",
  pass: "Aprovados",
  fail: "Falhas",
  passed: "Aprovados",
  failed: "Falhas",
  total: "Total",
  skipped: "Ignorados",
  info: "Informações",
  warning: "Avisos",
  error: "Erros",
  success: "Sucessos",
  added: "Adicionados",
  removed: "Removidos",
  changed: "Alterados",
};
export function OverviewMetrics({
  counts,
}: {
  counts: Record<string, number>;
}) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {Object.entries(counts).map(([key, value]) => (
        <div key={key} className="min-w-0 rounded-md bg-muted/40 p-2">
          <div className="text-xs text-muted-foreground break-words">
            {labels[key] ?? key}
          </div>
          <div className="text-xl font-semibold tabular-nums text-foreground">
            {value.toLocaleString("pt-BR")}
          </div>
        </div>
      ))}
    </div>
  );
}
