import type { GardenBlock } from './schema';

import { InlineGardenText } from './InlineGardenText';

type Dashboard = Extract<GardenBlock, { type: 'dashboard' }>;

export function DashboardWidget({
  block,
  onChange,
}: {
  block: Dashboard;
  onChange?: (block: Dashboard) => void;
}) {
  const updateMetric = (id: string, patch: Partial<Dashboard['metrics'][number]>) =>
    onChange?.({
      ...block,
      metrics: block.metrics.map((metric) => (metric.id === id ? { ...metric, ...patch } : metric)),
    });
  return (
    <section className="space-y-3 rounded-xl border border-border p-3">
      <h3 className="text-sm font-medium">
        <InlineGardenText
          value={block.title}
          label="Título do painel"
          onSave={onChange && ((title) => onChange({ ...block, title }))}
        />
      </h3>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
        {block.metrics.map((metric) => (
          <div
            key={metric.id}
            className="min-w-0 space-y-1 rounded-lg border border-border bg-muted/30 p-3"
          >
            <p className="break-words text-xs text-muted-foreground">
              <InlineGardenText
                value={metric.title}
                label="Título da métrica"
                onSave={onChange && ((title) => updateMetric(metric.id, { title }))}
              />
            </p>
            <p className="break-all text-xl font-semibold tabular-nums">
              <InlineGardenText
                value={metric.value.toLocaleString('pt-BR')}
                label="Valor da métrica"
                onSave={
                  onChange &&
                  ((value) => {
                    const normalized = value.trim().replace(/\./g, '').replace(',', '.');
                    if (
                      /^[+-]?\d+(?:\.\d+)?$/.test(normalized) &&
                      Number.isFinite(Number(normalized))
                    ) {
                      updateMetric(metric.id, { value: Number(normalized) });
                    }
                  })
                }
              />
              <InlineGardenText
                value={metric.unit ?? ''}
                label="Unidade da métrica"
                onSave={onChange && ((unit) => updateMetric(metric.id, { unit }))}
              />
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
