import { Button } from "@rodkisten/girassol/react";
import { ClipboardCheck, ArrowUpRight } from "lucide-react";
import type { LifeInvestigationRecord } from "@rodkisten/jardim-contracts/life";
import type { LifeEntry } from "./store";
import { memoryDate, memoryTitle } from "./life-timeline";
import { evidenceGaps } from "./life-investigation-workbench";
import { connectionEvidence } from "./life-investigation";
import type { LifeContext } from "./context-domain";

type Suggestion = { entry: LifeEntry; shared: number; period: boolean };
const field = "w-full min-w-0 rounded-xl border border-border bg-background p-3 text-base text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";
const reviewLabels = {
  open: "Aguardando revisão",
  "needs-evidence": "Buscar mais evidências",
  dismissed: "Descartar hipótese",
  plausible: "Manter como hipótese",
} as const;

export function InvestigationNotebook({ anchor, sources, suggestions, contexts, validContextIds, draft, onChange, onSelect, onOpen }: {
  anchor: LifeEntry;
  sources: LifeEntry[];
  suggestions: Suggestion[];
  contexts: LifeContext[];
  validContextIds: ReadonlySet<string>;
  draft: LifeInvestigationRecord;
  onChange: (change: Partial<LifeInvestigationRecord>) => void;
  onSelect: (id: string) => void;
  onOpen: (id: string) => void;
}) {
  const selected = [anchor, ...sources];
  const gaps = selected.map((entry) => ({ entry, ...evidenceGaps(entry, validContextIds) }));
  const missing = gaps.filter((item) => item.quality !== "day" || !item.linked || item.unavailable);
  const next = suggestions.filter((item) => !draft.sourceIds.includes(item.entry.id)).slice(0, 4);
  const comparisons = sources.map((entry) => ({ entry, ...connectionEvidence(anchor, entry, contexts) }));
  return (
    <section className="min-w-0 space-y-5">
      <div className="space-y-3 rounded-2xl border border-border/70 bg-card p-3">
        <h2 className="font-serif text-xl">Caderno de investigação</h2>
        <label className="block space-y-1 text-sm font-medium">O que você quer descobrir?
          <textarea rows={2} maxLength={500} className={field} value={draft.question} onChange={(event) => onChange({ question: event.target.value, review: "open", reviewedAt: null })} placeholder="Escreva uma pergunta para orientar a busca" />
        </label>
        <label className="block space-y-1 text-sm font-medium">Anotações e observações
          <textarea rows={4} maxLength={3000} className={field} value={draft.notes} onChange={(event) => onChange({ notes: event.target.value })} placeholder="Registre o que lembra, sem misturar com o que ainda é hipótese" />
        </label>
      </div>
      <section className="space-y-2">
        <h2 className="font-serif text-xl">Informações faltantes</h2>
        {!missing.length && <p className="text-sm text-muted-foreground">As fontes têm dia e contexto registrados. Isso não comprova a narrativa.</p>}
        {missing.map(({ entry, quality, linked, unavailable }) => (
          <article key={entry.id} className="space-y-2 rounded-xl border border-border/70 bg-card p-3">
            <h3 className="line-clamp-2 break-words text-sm font-medium">{memoryTitle(entry)}</h3>
            <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
              {quality === "unknown" && <li>Data ainda não registrada.</li>}
              {quality === "approximate" && <li>Data aproximada; consultar a fonte original.</li>}
              {quality === "period" && <li>Período registrado sem dia preciso.</li>}
              {!linked && <li>Nenhum contexto disponível.</li>}
              {unavailable > 0 && <li>{unavailable} vínculo(s) indisponível(is).</li>}
            </ul>
            <Button type="button" variant="outline" className="min-h-11" onClick={() => onOpen(entry.id)}>Abrir fonte <ArrowUpRight aria-hidden="true" className="size-4" /></Button>
          </article>
        ))}
      </section>
      <section className="space-y-2">
        <h2 className="font-serif text-xl">Próximas fontes para consultar</h2>
        <p className="text-xs text-muted-foreground">Apenas pistas por contexto explícito ou período registrado, não por inteligência artificial.</p>
        {!next.length && <p className="text-sm text-muted-foreground">Não há outras pistas por estes critérios. Use a busca para explorar os registros.</p>}
        {next.map((item) => (
          <article key={item.entry.id} className="space-y-2 rounded-xl border border-border/70 bg-card p-3">
            <h3 className="line-clamp-2 break-words text-sm font-medium">{memoryTitle(item.entry)}</h3>
            <p className="text-xs text-muted-foreground">{memoryDate(item.entry.temporal)} · {item.shared ? "Contexto compartilhado" : "Período sobreposto"}{item.shared && item.period ? " e período sobreposto" : ""}</p>
            <Button type="button" variant="outline" className="min-h-11 w-full" disabled={draft.sourceIds.length >= 7} onClick={() => onSelect(item.entry.id)}>Adicionar à investigação</Button>
          </article>
        ))}
      </section>
      <section className="space-y-3 rounded-2xl border border-border/70 bg-card p-3">
        <h2 className="flex items-center gap-2 font-serif text-xl"><ClipboardCheck aria-hidden="true" className="size-5 text-primary" /> Hipótese e revisão</h2>
        <label className="block space-y-1 text-sm font-medium">Hipótese escrita por você
          <textarea rows={3} maxLength={1500} className={field} value={draft.hypothesis} onChange={(event) => onChange({ hypothesis: event.target.value, review: "open", reviewedAt: null })} placeholder="Uma possibilidade a investigar, ainda não confirmada" />
        </label>
        {comparisons.length > 0 && <ul className="space-y-2 rounded-xl border border-border/60 p-3 text-xs text-muted-foreground">
          {comparisons.map((item) => <li key={item.entry.id} className="space-y-1"><p className="break-words font-medium text-foreground">{memoryTitle(item.entry)}</p><p>{item.shared.length} contexto(s) explícito(s) em comum · {item.temporal === "overlap" ? "períodos sobrepostos" : item.temporal === "separate" ? "períodos distintos" : "data insuficiente"}</p></li>)}
        </ul>}
        <p className="text-xs text-muted-foreground">A avaliação é sua, não confirma a ocorrência e não altera vínculos automaticamente.</p>
        <label className="block space-y-1 text-sm font-medium">Decisão de revisão
          <select className={field} value={draft.review} disabled={!draft.hypothesis.trim()} onChange={(event) => {
            const value = event.target.value as LifeInvestigationRecord["review"];
            onChange({ review: value, reviewedAt: value === "open" ? null : Date.now() });
          }}>
            {Object.entries(reviewLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <p className="text-xs text-muted-foreground">{draft.reviewedAt ? "Revisão registrada no rascunho. As fontes podem mudar posteriormente." : "Nenhuma decisão de revisão registrada."}</p>
      </section>
    </section>
  );
}
