import { Button } from "@rodkisten/girassol/react";
import { ChevronRight, Network } from "lucide-react";
import { type LifeEntry } from "./store";
import type { LifeContext } from "./context-domain";
import { filterMemories, memoryDate, memoryTitle } from "./life-timeline";

export function RelatedMemories({ entry, entries, contexts, onOpen, onEdit, onInvestigate }: {
  entry: LifeEntry; entries: LifeEntry[]; contexts: LifeContext[];
  onOpen: (id: string) => void; onEdit: () => void; onInvestigate: (id?: string) => void;
}) {
  const common = contexts.filter((context) => entry.contextIds?.includes(context.id));
  const others = entries.filter((item) => item.id !== entry.id);
  const related = filterMemories(others.filter((item) =>
    common.some((context) => item.contextIds?.includes(context.id)),
  ), contexts, "", "all", "", false);
  return (
    <section className="min-w-0 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-serif text-xl">Lembranças relacionadas</h2>
        <Button variant="outline" className="min-h-11 shrink-0" onClick={() => onInvestigate()}><Network aria-hidden="true" className="size-4" /> Investigar</Button>
      </div>
      {!related.length && <p className="text-sm text-muted-foreground">{common.length ? "Nenhuma outra lembrança neste contexto." : "Adicione uma pessoa ou capítulo para conectar lembranças."}</p>}
      {related.slice(0, 5).map((item) => <button key={item.id} type="button" onClick={() => onOpen(item.id)} className="flex w-full min-w-0 items-center gap-2 rounded-xl border border-border/60 bg-card p-3 text-left focus-visible:ring-2 focus-visible:ring-ring">
        <span className="min-w-0 flex-1"><span className="block line-clamp-2 break-words text-sm font-medium">{memoryTitle(item)}</span><span className="block text-xs text-muted-foreground">{memoryDate(item.temporal)} · {common.filter((context) => item.contextIds?.includes(context.id)).map((context) => context.name).join(", ")}</span></span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
      </button>)}
      {related.length > 5 && <p className="text-xs text-muted-foreground">Mais {related.length - 5} nos perfis dos contextos.</p>}
      {!common.length && <Button type="button" variant="outline" className="min-h-11" onClick={onEdit}>Editar contextos</Button>}
    </section>
  );
}
