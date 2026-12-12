import type { OverviewPayload } from "./types";
import { OverviewSection } from "./OverviewSection";

export function OverviewWidget({ block }: { block: OverviewPayload }) {
  return (
    <section className="min-w-0 rounded-xl border border-border bg-card p-3 space-y-3">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-foreground">{block.title}</h3>
        <span className="text-xs text-muted-foreground">
          {
            { passed: "Aprovado", failed: "Falhou", unknown: "Desconhecido" }[
              block.status
            ]
          }
        </span>
      </header>
      {block.components.map((component, index) => (
        <OverviewSection key={component.type + index} component={component} />
      ))}
    </section>
  );
}
