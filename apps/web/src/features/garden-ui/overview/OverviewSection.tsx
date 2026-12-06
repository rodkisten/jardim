import type { OverviewComponent } from './schema';

const labels: Record<OverviewComponent['type'],string> = {
 'command-result':'Execução','metric-grid':'Métricas','test-results':'Testes','dependency-changes':'Dependências','security-audit':'Segurança','build-steps':'Etapas','diagnostics':'Diagnósticos','stack-trace':'Stack trace','duration-chart':'Duração','cache-stats':'Cache','log-viewer':'Logs',
};
export function OverviewSection({component}:{component:OverviewComponent}) {
 return <details className="min-w-0 rounded-lg border border-border p-2" open={component.type==='command-result'||component.type==='metric-grid'}>
  <summary className="cursor-pointer text-sm font-medium">{labels[component.type]}</summary>
  <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap break-all text-xs text-muted-foreground">{JSON.stringify(component,null,2)}</pre>
 </details>;
}
