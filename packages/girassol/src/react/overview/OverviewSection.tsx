import { OverviewLogs } from "./OverviewLogs";
import { OverviewBuildSteps } from "./OverviewBuildSteps";
import { OverviewDiagnostics } from "./OverviewDiagnostics";
import type { OverviewComponent } from "./types";
import { OverviewMetrics } from "./OverviewMetrics";
import { OverviewTests } from "./OverviewTests";
import { OverviewDuration } from "./OverviewDuration";
import { OverviewCache } from "./OverviewCache";

const labels: Record<OverviewComponent["type"], string> = {
  "command-result": "Execução",
  "metric-grid": "Métricas",
  "test-results": "Testes",
  "dependency-changes": "Dependências",
  "security-audit": "Segurança",
  "build-steps": "Etapas",
  diagnostics: "Diagnósticos",
  "stack-trace": "Stack trace",
  "duration-chart": "Duração",
  "cache-stats": "Cache",
  "log-viewer": "Logs",
};
export function OverviewSection({
  component: c,
}: {
  component: OverviewComponent;
}) {
  const content = renderOverview(c);
  return (
    <section className="min-w-0 space-y-2 border-t border-border pt-3">
      <h4 className="text-sm font-semibold text-foreground">
        {labels[c.type]}
      </h4>
      {content}
    </section>
  );
}

function renderOverview(c: OverviewComponent) {
  switch (c.type) {
    case "metric-grid":
      return <OverviewMetrics counts={c.counts} />;
    case "test-results":
      return <OverviewTests component={c} />;
    case "duration-chart":
      return <OverviewDuration component={c} />;
    case "cache-stats":
      return <OverviewCache component={c} />;
    case "dependency-changes":
      return <OverviewMetrics counts={c.counts} />;

    default:
      return renderExecution(c);
  }
}

function renderExecution(c: OverviewComponent) {
  switch (c.type) {
    case "command-result":
      return (
        <div className="text-sm tabular-nums">
          {c.duration_ms.toFixed(2)} ms · Exit {c.exit_code ?? "—"}
          {c.error && <p className="break-all text-red-500">{c.error}</p>}
        </div>
      );
    case "security-audit":
      return (
        <div>
          <OverviewMetrics counts={{ vulnerabilidades: c.summary.total }} />
          {c.summary.breakdown && (
            <p className="text-xs text-muted-foreground">
              {c.summary.breakdown}
            </p>
          )}
        </div>
      );
    case "stack-trace":
      return (
        <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-all text-xs">
          {c.frames.join("\n")}
        </pre>
      );
    case "log-viewer":
      return <OverviewLogs component={c} />;
    case "build-steps":
      return <OverviewBuildSteps events={c.events} />;
    case "diagnostics":
      return <OverviewDiagnostics events={c.events} />;
    default:
      return null;
  }
}
