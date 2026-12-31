import { Button } from "@rodkisten/girassol/react";
import { SlidersHorizontal } from "lucide-react";
import type { LifeContext } from "./context-domain";
import { contextLabels } from "./context-domain";
import { dateQualityLabels, defaultInvestigationFilters, invalidInvestigationPeriod, type InvestigationFilters as Filters } from "./life-investigation-workbench";

const field = "min-h-11 w-full min-w-0 rounded-xl border border-border bg-background px-3 text-base text-foreground";

export function InvestigationFilters({ value, contexts, hasAnchor, onChange }: {
  value: Filters;
  contexts: LifeContext[];
  hasAnchor: boolean;
  onChange: (value: Filters) => void;
}) {
  const count = Object.keys(defaultInvestigationFilters).filter((key) => {
    const name = key as keyof Filters;
    return value[name] !== defaultInvestigationFilters[name];
  }).length;
  function change<K extends keyof Filters>(key: K, next: Filters[K]) {
    onChange({ ...value, [key]: next });
  }
  const invalid = invalidInvestigationPeriod(value);

  return (
    <details className="rounded-2xl border border-border/70 bg-card">
      <summary className="min-h-12 cursor-pointer rounded-2xl px-3 py-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="inline-flex items-center gap-2"><SlidersHorizontal aria-hidden="true" className="size-4 text-primary" /> Filtros{count ? " · " + count + " ativos" : ""}</span>
      </summary>
      <div className="space-y-3 border-t border-border/60 p-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-xs text-muted-foreground">
            Tipo de lembrança
            <select className={field} value={value.kind} onChange={(event) => change("kind", event.target.value as Filters["kind"])}>
              <option value="all">Todos</option><option value="seed">Sementes</option><option value="event">Acontecimentos</option>
            </select>
          </label>
          <label className="space-y-1 text-xs text-muted-foreground">
            Precisão da data registrada
            <select className={field} value={value.quality} onChange={(event) => change("quality", event.target.value as Filters["quality"])}>
              <option value="all">Todas</option>
              {Object.entries(dateQualityLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
        </div>
        <label className="block space-y-1 text-xs text-muted-foreground">
          Contexto explícito
          <select className={field} value={value.contextId} onChange={(event) => change("contextId", event.target.value)}>
            <option value="">Todos</option>
            {value.contextId && !contexts.some((item) => item.id === value.contextId) && <option value={value.contextId}>Contexto indisponível</option>}
            {contexts.map((context) => <option key={context.id} value={context.id}>{context.name} · {contextLabels[context.kind]}</option>)}
          </select>
        </label>
        {hasAnchor && <label className="block space-y-1 text-xs text-muted-foreground">
          Relação com a referência
          <select className={field} value={value.relation} onChange={(event) => change("relation", event.target.value as Filters["relation"])}>
            <option value="all">Todas</option><option value="shared">Contexto compartilhado</option><option value="overlap">Período sobreposto</option><option value="unrelated">Sem pista por estes critérios</option>
          </select>
        </label>}
        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block min-w-0 space-y-1 text-xs text-muted-foreground">A partir de
            <input type="date" className={field} value={value.from} aria-invalid={invalid} onChange={(event) => change("from", event.target.value)} />
          </label>
          <label className="block min-w-0 space-y-1 text-xs text-muted-foreground">Até
            <input type="date" className={field} value={value.to} aria-invalid={invalid} onChange={(event) => change("to", event.target.value)} />
          </label>
        </div>
        {invalid ? <p role="alert" className="text-sm text-muted-foreground">A data inicial deve ser anterior ou igual à final.</p> :
          <p className="text-xs text-muted-foreground">O intervalo usa as datas registradas e inclui períodos que o interceptam. Fontes sem data não entram nesse filtro.</p>}
        <Button type="button" variant="outline" className="min-h-11 w-full" disabled={!count} onClick={() => onChange(defaultInvestigationFilters)}>Limpar filtros</Button>
      </div>
    </details>
  );
}
