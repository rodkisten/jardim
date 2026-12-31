import { Button } from "@rodkisten/girassol/react";
import { CalendarDays, GitCompare, X, ArrowUpRight } from "lucide-react";
import type { LifeEntry } from "./store";
import { memoryDate, memoryTitle } from "./life-timeline";
import { chronologicalEvidence, dateQualityLabels, evidenceGaps, maxComparisonSources } from "./life-investigation-workbench";

export function EvidenceQuality({ entry, validContextIds }: {
  entry: LifeEntry;
  validContextIds: ReadonlySet<string>;
}) {
  const gaps = evidenceGaps(entry, validContextIds);
  return (
    <span className="flex flex-wrap gap-1.5 text-xs">
      <span className="rounded-full border border-border bg-muted/50 px-2 py-1 text-muted-foreground">{dateQualityLabels[gaps.quality]}</span>
      <span className="rounded-full border border-border bg-muted/50 px-2 py-1 text-muted-foreground">{gaps.linked ? gaps.linked + (gaps.linked === 1 ? " contexto registrado" : " contextos registrados") : "Sem contexto disponível"}</span>
      {gaps.unavailable > 0 && <span className="rounded-full border border-border px-2 py-1 text-muted-foreground">{gaps.unavailable} {gaps.unavailable === 1 ? "vínculo indisponível" : "vínculos indisponíveis"}</span>}
    </span>
  );
}

export function InvestigationSources({ anchor, sources, activeId, onSelect, onRemove, onOpen, onAdd }: {
  anchor: LifeEntry;
  sources: LifeEntry[];
  activeId?: string;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onOpen: (id: string) => void;
  onAdd: () => void;
}) {
  return (
    <section className="min-w-0 space-y-3 rounded-2xl border border-border/70 bg-card p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif text-xl">Fontes da investigação</h2>
        <span className="text-xs tabular-nums text-muted-foreground">{1 + sources.length}/{1 + maxComparisonSources}</span>
      </div>
      <button type="button" onClick={() => onOpen(anchor.id)} className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-primary/40 bg-primary/5 p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="shrink-0 font-medium text-primary">A</span>
        <span className="min-w-0 flex-1"><span className="block line-clamp-2 break-words text-sm font-medium">{memoryTitle(anchor)}</span><span className="block text-xs text-muted-foreground">Referência · {memoryDate(anchor.temporal)}</span></span>
        <ArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
      </button>
      <ul className="space-y-1.5">
        {sources.map((entry) => (
          <li key={entry.id} className="flex min-w-0 items-stretch gap-1.5">
            <button type="button" aria-pressed={activeId === entry.id} onClick={() => onSelect(entry.id)}
              className={"flex min-h-14 min-w-0 flex-1 items-center gap-2 rounded-xl border p-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring " + (activeId === entry.id ? "border-primary/50 bg-primary/5" : "border-border bg-background")}>
              <GitCompare aria-hidden="true" className="size-4 shrink-0 text-primary" />
              <span className="min-w-0 flex-1"><span className="block line-clamp-2 break-words text-sm font-medium">{memoryTitle(entry)}</span><span className="block text-xs text-muted-foreground">{activeId === entry.id ? "Fonte B ativa · " : ""}{memoryDate(entry.temporal)}</span></span>
            </button>
            <Button type="button" variant="ghost" size="icon" className="size-11 shrink-0 self-center" aria-label={"Retirar da investigação: " + memoryTitle(entry).slice(0, 100)} onClick={() => onRemove(entry.id)}><X aria-hidden="true" className="size-4" /></Button>
          </li>
        ))}
      </ul>
      <Button type="button" variant="outline" className="min-h-11 w-full" disabled={sources.length >= maxComparisonSources} onClick={onAdd}>Adicionar outra fonte</Button>
      {sources.length >= maxComparisonSources && <p className="text-xs text-muted-foreground">Limite desta sessão. Retire uma fonte para adicionar outra.</p>}
    </section>
  );
}

function ChronologyRow({ entry, anchorId, validContextIds, onOpen, onCompare }: {
  entry: LifeEntry;
  anchorId: string;
  validContextIds: ReadonlySet<string>;
  onOpen: (id: string) => void;
  onCompare: (id: string) => void;
}) {
  return (
    <li className="relative min-w-0 border-l border-border pl-4">
      <span aria-hidden="true" className="absolute -left-1 top-5 size-2 rounded-full bg-primary" />
      <article className="min-w-0 space-y-2 rounded-xl border border-border/70 bg-card p-3">
        <p className="text-xs font-medium text-primary">{entry.id === anchorId ? "Referência · " : ""}{memoryDate(entry.temporal)}</p>
        <h3 className="break-words font-serif text-lg">{memoryTitle(entry)}</h3>
        <EvidenceQuality entry={entry} validContextIds={validContextIds} />
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" className="min-h-11" onClick={() => onOpen(entry.id)}>Abrir fonte</Button>
          {entry.id !== anchorId && <Button type="button" variant="ghost" className="min-h-11" onClick={() => onCompare(entry.id)}>Comparar com A</Button>}
        </div>
      </article>
    </li>
  );
}

export function EvidenceChronology({ anchor, sources, validContextIds, onOpen, onCompare }: {
  anchor: LifeEntry;
  sources: LifeEntry[];
  validContextIds: ReadonlySet<string>;
  onOpen: (id: string) => void;
  onCompare: (id: string) => void;
}) {
  const { dated, undated } = chronologicalEvidence([anchor, ...sources]);
  const row = (entry: LifeEntry) => <ChronologyRow key={entry.id} entry={entry} anchorId={anchor.id} validContextIds={validContextIds} onOpen={onOpen} onCompare={onCompare} />;
  return (
    <section className="min-w-0 space-y-4">
      <div className="space-y-1">
        <h2 className="flex items-center gap-2 font-serif text-xl"><CalendarDays aria-hidden="true" className="size-5 text-primary" /> Cronologia das fontes</h2>
        <p className="text-xs text-muted-foreground">Ordem pelo início do intervalo registrado, não pela data de criação. Períodos podem se sobrepor; a ordem não comprova sequência real.</p>
      </div>
      {dated.length ? <ol className="space-y-3">{dated.map((item) => row(item.entry))}</ol> : <p className="rounded-xl border border-dashed border-border p-3 text-sm text-muted-foreground">Nenhuma das fontes possui uma data registrada.</p>}
      {undated.length > 0 && <section className="space-y-2"><h3 className="font-serif text-lg">Sem data registrada</h3><p className="text-xs text-muted-foreground">Estas fontes não foram posicionadas na cronologia.</p><ul className="space-y-3">{undated.map(row)}</ul></section>}
    </section>
  );
}
