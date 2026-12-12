import { useState } from "react";
import { filterTests } from "./filters";
import type { OverviewComponent } from "./types";
import { OverviewMetrics } from "./OverviewMetrics";
export function OverviewTests({
  component,
}: {
  component: Extract<OverviewComponent, { type: "test-results" }>;
}) {
  const { counts, results } = component;
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("original");
  const visible = filterTests(results ?? [], query, status, sort);
  const passed = counts.pass ?? 0,
    failed = counts.fail ?? 0,
    total = counts.tests ?? passed + failed;
  return (
    <div className="space-y-2">
      <OverviewMetrics counts={counts} />
      {total > 0 && (
        <div
          className="flex h-2 overflow-hidden rounded-full bg-muted"
          role="img"
          aria-label={passed + " aprovados, " + failed + " falhas"}
        >
          <div
            className="bg-emerald-500"
            style={{ width: Math.min(100, (passed / total) * 100) + "%" }}
          />
          <div
            className="bg-red-500"
            style={{ width: Math.min(100, (failed / total) * 100) + "%" }}
          />
        </div>
      )}
      {!!results?.length && (
        <details>
          <summary className="cursor-pointer text-xs text-muted-foreground">
            Ver {results.length} cenários
          </summary>
          <div className="mt-2 grid gap-2">
            <input
              aria-label="Buscar testes"
              placeholder="Buscar testes"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="min-w-0 rounded-md border border-border bg-background p-2 text-base"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="Status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="min-w-0 rounded-md border border-border bg-background p-2 text-base"
              >
                <option value="all">Todos</option>
                <option value="passed">Aprovados</option>
                <option value="failed">Falhas</option>
              </select>
              <select
                aria-label="Ordenação"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="min-w-0 rounded-md border border-border bg-background p-2 text-base"
              >
                <option value="original">Original</option>
                <option value="slow">Mais lentos</option>
                <option value="fast">Mais rápidos</option>
              </select>
            </div>
            <p className="text-xs text-muted-foreground">
              {visible.length} de {results.length} cenários
            </p>
          </div>
          <div className="mt-2 max-h-80 overflow-auto divide-y divide-border">
            {visible.map((row, i) => (
              <div key={i} className="py-2 text-xs">
                <div className="flex items-start gap-2">
                  <span
                    className={
                      row.passed === true
                        ? "text-emerald-500"
                        : row.passed === false
                          ? "text-red-500"
                          : "text-muted-foreground"
                    }
                  >
                    {row.passed === true
                      ? "✓"
                      : row.passed === false
                        ? "×"
                        : "·"}
                  </span>
                  <code className="min-w-0 flex-1 break-all">
                    {String(row.source ?? row.name ?? "Cenário")}
                  </code>
                  {typeof row.ms === "number" && (
                    <span className="shrink-0 tabular-nums text-muted-foreground">
                      {row.ms.toFixed(2)} ms
                    </span>
                  )}
                </div>
                {typeof row.expected === "string" && (
                  <div className="pl-4 break-all text-muted-foreground">
                    → {row.expected}
                  </div>
                )}
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
