import type { GardenBlock } from './schema';

export function DashboardWidget({ block }: { block: Extract<GardenBlock, { type: 'dashboard' }> }) {
  return (
    <section className="space-y-3 rounded-xl border border-border p-3">
      <h3 className="text-sm font-medium">{block.title}</h3>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
        {block.metrics.map((metric) => (
          <div
            key={metric.id}
            className="min-w-0 space-y-1 rounded-lg border border-border bg-muted/30 p-3"
          >
            <p className="break-words text-xs text-muted-foreground">{metric.title}</p>
            <p className="break-all text-xl font-semibold tabular-nums">
              {metric.value.toLocaleString('pt-BR')}
              {metric.unit}
            </p>
            {metric.change !== undefined && (
              <p className="text-xs tabular-nums text-muted-foreground">
                {metric.change > 0 ? '↑ +' : metric.change < 0 ? '↓ ' : ''}
                {metric.change.toLocaleString('pt-BR')}%
              </p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
