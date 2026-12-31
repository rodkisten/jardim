import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Button } from "@rodkisten/girassol/react";
import { ArrowUpRight, CalendarDays, Link2 } from "lucide-react";
import { lifeDB, type LifeEntry } from "./store";
import type { LifeContext } from "./context-domain";
import { contextLabels } from "./context-domain";
import { connectionEvidence, type ContextLinkReviewSnapshot } from "./life-investigation";
import { memoryDate, memoryTitle } from "./life-timeline";
import { mediaMarkerId, mediaMarkerPlacement } from "../../utils/markdown-media";
import { MemoryCover } from "./MemoryCover";
import { EvidenceQuality } from "./InvestigationSources";
import { ContextIdentity } from "./ContextIdentity";

export function EvidenceRecord({ entry, label, validContextIds, onOpen }: {
  entry: LifeEntry;
  label: string;
  validContextIds: ReadonlySet<string>;
  onOpen: (id: string) => void;
}) {
  const coverIds = useMemo(() => [entry.id], [entry.id]);
  const [attempt, setAttempt] = useState(0);
  const media = useLiveQuery(async () => {
    try {
      return await lifeDB().assets.where("entryId").equals(entry.id).count();
    } catch {
      return null;
    }
  }, [entry.id, attempt]);
  return (
    <article className="min-w-0 space-y-3 rounded-2xl border border-border/70 bg-card p-3">
      <p className="text-xs font-medium text-primary">{label} · {entry.kind === "seed" ? "Semente" : "Acontecimento"}</p>
      <h3 className="break-words font-serif text-xl leading-tight">{memoryTitle(entry)}</h3>
      <p className="flex items-start gap-2 text-sm text-muted-foreground"><CalendarDays aria-hidden="true" className="mt-0.5 size-4 shrink-0" />{memoryDate(entry.temporal)}</p>
      <EvidenceQuality entry={entry} validContextIds={validContextIds} />
      <MemoryCover entryIds={coverIds} />
      <details className="rounded-xl border border-border/60 p-3">
        <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium">Recordação original</summary>
        <p className="whitespace-pre-wrap break-words text-sm">{entry.original}</p>
      </details>
      {entry.narrative && entry.narrative !== entry.original && <details className="rounded-xl border border-border/60 p-3">
        <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium">Narrativa guardada</summary>
        <p className="whitespace-pre-wrap break-words text-sm">{entry.narrative.split("\n").map((line) => mediaMarkerId(line) ? mediaMarkerPlacement(line).caption ?? "" : line).join("\n")}</p>
      </details>}
      {media === undefined ? <p role="status" className="text-xs text-muted-foreground">Consultando mídias locais…</p> :
        media === null ? <div className="space-y-1"><p className="text-xs text-muted-foreground">Mídias indisponíveis.</p><Button type="button" variant="outline" className="min-h-11" onClick={() => setAttempt((value) => value + 1)}>Tentar novamente</Button></div> :
        <p className="text-xs tabular-nums text-muted-foreground">{media === 0 ? "Nenhum registro de mídia associado" : media + (media === 1 ? " registro de mídia associado" : " registros de mídia associados")}</p>}
      <Button type="button" variant="outline" className="min-h-11 w-full" onClick={() => onOpen(entry.id)}>Abrir fonte <ArrowUpRight aria-hidden="true" className="size-4" /></Button>
    </article>
  );
}

export function InvestigationConnections({ source, target, contexts, onContext, onReview }: {
  source: LifeEntry;
  target: LifeEntry;
  contexts: LifeContext[];
  onContext: (id: string) => void;
  onReview: (review: ContextLinkReviewSnapshot) => void;
}) {
  const evidence = useMemo(() => connectionEvidence(source, target, contexts), [source, target, contexts]);
  const [limit, setLimit] = useState(12);
  return (
    <section className="min-w-0 space-y-4 rounded-2xl border border-border/70 bg-card p-3">
      <div className="space-y-1">
        <h3 className="flex items-center gap-2 font-serif text-xl"><Link2 aria-hidden="true" className="size-5 text-primary" /> Conexões registradas</h3>
        <p className="text-xs text-muted-foreground">A e B são as duas fontes. As linhas representam somente contextos existentes nelas.</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="min-w-0 rounded-xl border border-primary/40 bg-muted/40 p-3"><p className="text-xs font-medium text-primary">A</p><p className="line-clamp-2 break-words text-sm">{memoryTitle(source)}</p></div>
        <div className="min-w-0 rounded-xl border border-border bg-muted/40 p-3"><p className="text-xs font-medium text-muted-foreground">B</p><p className="line-clamp-2 break-words text-sm">{memoryTitle(target)}</p></div>
      </div>
      <div className="rounded-xl border border-border/70 p-3 text-sm">
        <p className="font-medium">{evidence.temporal === "overlap" ? "Períodos sobrepostos" : evidence.temporal === "separate" ? "Períodos registrados distintos" : "Data insuficiente para comparar"}</p>
        <p className="mt-1 text-xs text-muted-foreground">{evidence.temporal === "overlap" ? "Possibilidade temporal, não prova de simultaneidade. A precisão original é mantida." : evidence.temporal === "separate" ? "Os intervalos registrados não se sobrepõem; as datas podem estar incompletas." : "Nenhuma data foi presumida."}</p>
        <p className="mt-2 text-xs text-muted-foreground">{evidence.shared.length} {evidence.shared.length === 1 ? "contexto explícito compartilhado" : "contextos explícitos compartilhados"}</p>
      </div>
      {!evidence.nodes.length && <p className="text-sm text-muted-foreground">Não há contextos existentes vinculados a estas duas lembranças. Edite uma das fontes para adicionar um contexto.</p>}
      <ul className="space-y-3">
        {evidence.nodes.slice(0, limit).map((node) => (
          <li key={node.context.id} className="space-y-1.5">
            <div aria-hidden="true" className="grid h-5 grid-cols-2">
              <span className={node.source ? "mx-auto h-full w-px bg-primary/70" : ""} />
              <span className={node.target ? "mx-auto h-full w-px bg-muted-foreground/70" : ""} />
            </div>
            <button type="button" onClick={() => onContext(node.context.id)} className="flex min-h-14 w-full min-w-0 items-center gap-2 rounded-xl border border-border bg-background p-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <ContextIdentity context={node.context} />
              <span className="min-w-0 flex-1"><span className="block break-words text-sm font-medium">{node.context.name}</span><span className="block text-xs text-muted-foreground">{contextLabels[node.context.kind]} · {node.source && node.target ? "A e B" : node.source ? "Somente A" : "Somente B"}</span></span>
              <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            </button>
            {node.source && <Button type="button" variant="outline" className="min-h-11 w-full" onClick={() => onReview({ source, target, context: node.context, action: node.target ? "remove" : "add" })}>
              {node.target ? "Revisar retirada de B" : "Revisar adição a B"}
            </Button>}
          </li>
        ))}
      </ul>
      {evidence.nodes.length > limit && <Button type="button" variant="outline" className="min-h-11 w-full" onClick={() => setLimit((value) => value + 12)}>Mostrar mais contextos</Button>}
    </section>
  );
}
