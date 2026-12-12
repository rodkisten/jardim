export type CatechismCoverage = {
  expected: number;
  present: number;
  missing: number[];
  duplicates: number[];
  complete: boolean;
};

export function CatechismIntegrity({
  coverage,
}: {
  coverage: CatechismCoverage;
}) {
  const percent = Math.round((coverage.present / coverage.expected) * 100);
  return (
    <section
      className="space-y-2 rounded-xl border border-border p-3 text-sm"
      aria-label="Integridade do Catecismo"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold">Cobertura do Catecismo</h3>
        <span className="text-muted-foreground">
          {coverage.complete ? "Completa" : "Parcial ou com duplicidades"}
        </span>
      </div>
      <progress
        className="w-full"
        value={coverage.present}
        max={coverage.expected}
        aria-label="Cobertura dos parágrafos"
      />
      <p>
        {percent}% · {coverage.present} de {coverage.expected} parágrafos
      </p>
      <p className="text-muted-foreground">
        {coverage.missing.length} ausentes · {coverage.duplicates.length}{" "}
        duplicados
      </p>
      {!coverage.complete && (
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer">Ver referências</summary>
          <p className="max-h-32 overflow-auto break-words">
            Ausentes: {coverage.missing.join(", ") || "Nenhum"}
          </p>
          <p className="break-words">
            Duplicados: {coverage.duplicates.join(", ") || "Nenhum"}
          </p>
        </details>
      )}
    </section>
  );
}
