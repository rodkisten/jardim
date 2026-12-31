import { useMemo } from "react";
import { GitCompare } from "lucide-react";
import { Button } from "@rodkisten/girassol/react";
import type { LifeEntry } from "./store";
import type { LifeContext } from "./context-domain";
import { memoryDate, memoryTitle } from "./life-timeline";
import { temporalBounds } from "./life-intelligence";
import { memoryConnections } from "./life-retrospective";
import { LifeSoundtrack } from "./LifeSoundtrack";

export function MemoryIntelligence({ entry, entries, contexts, onOpen, onCompare }: {
  entry: LifeEntry;
  entries: LifeEntry[];
  contexts: LifeContext[];
  onOpen: (id: string) => void;
  onCompare: (id: string) => void;
}) {
  const bounds = temporalBounds(entry.temporal);
  const nearby = useMemo(() => memoryConnections(entry, entries, new Set(contexts.map((context) => context.id))).slice(0, 5), [entry, entries, contexts]);
  if (!bounds && !nearby.length) return null;
  return (
    <section className="min-w-0 space-y-4">
      <div className="space-y-3 rounded-2xl border border-border/70 bg-card p-4">
        <h2 className="font-serif text-xl">Redescobertas</h2>
        <p className="text-xs text-muted-foreground">Sugestões locais por contexto explicitamente vinculado ou sobreposição de períodos. Não confirmam que os acontecimentos estiveram juntos.</p>
        {nearby.map((item) => <div key={item.entry.id} className="flex min-w-0 gap-2"><Button variant="outline"
          className="h-auto min-h-11 min-w-0 flex-1 justify-start whitespace-normal py-2 text-left" onClick={() => onOpen(item.entry.id)}>
          <span className="min-w-0 space-y-1 break-words">
            <span className="block">{memoryTitle(item.entry)}</span>
            <span className="block text-xs font-normal text-muted-foreground">{memoryDate(item.entry.temporal)} · {item.shared && item.period ? "Contexto compartilhado e período sobreposto" : item.shared ? "Contexto compartilhado" : "Período sobreposto"}</span>
          </span>
        </Button><Button type="button" variant="outline" size="icon" className="size-11 shrink-0" aria-label="Comparar com esta lembrança" onClick={() => onCompare(item.entry.id)}><GitCompare aria-hidden="true" className="size-4" /></Button></div>)}
        {!nearby.length && <p className="text-sm text-muted-foreground">Nenhuma outra lembrança relacionada pelos registros atuais.</p>}
      </div>
      {bounds && <LifeSoundtrack {...bounds} />}
    </section>
  );
}
