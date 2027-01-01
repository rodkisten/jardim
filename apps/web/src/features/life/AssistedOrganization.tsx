import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Button } from "@rodkisten/girassol/react";
import { lifeDB, type LifeEntry } from "./store";
import type { LifeContext } from "./context-domain";
import { canonical } from "../../utils/cloud-sync-equality";
import { useSemanticDiscovery } from "./intelligence/use-semantic-discovery";
import type { Evidence } from "./intelligence/foundation";

const emptyEntries: LifeEntry[] = [];
const emptyContexts: LifeContext[] = [];

export function AssistedOrganization({ entry, selected, onChange, disabled }: {
  entry: LifeEntry;
  selected: string[];
  onChange: (ids: string[]) => void;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  return <details className="min-w-0 rounded-xl border border-border p-3" onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium">Organização assistida</summary>
    {open && <Suggestions entry={entry} selected={selected} onChange={onChange} disabled={disabled} />}
  </details>;
}

function Suggestions({ entry, selected, onChange, disabled }: {
  entry: LifeEntry;
  selected: string[];
  onChange: (ids: string[]) => void;
  disabled: boolean;
}) {
  const records = useLiveQuery(async () => {
    const db = lifeDB();
    return { entries: await db.entries.toArray(), contexts: await db.contexts.toArray() };
  }, []);
  const entries = records?.entries ?? emptyEntries;
  const contexts = records?.contexts ?? emptyContexts;
  const { state, discover, refreshAndDiscover, cancel } = useSemanticDiscovery(entries, contexts, [entry.id], [], "organization");
  const [hidden, setHidden] = useState<string[]>([]);
  const stale = canonical(entries.find((item) => item.id === entry.id)) !== canonical(entry);
  const blocked = disabled || !records || stale || state?.phase === "loading";
  const report = state?.report;
  function cite(evidence: Evidence) {
    return <blockquote key={evidence.entryId + evidence.path + evidence.offset} className="border-l-2 border-border pl-2 text-xs break-words text-muted-foreground">
      <span className="block font-medium">{entries.find((item) => item.id === evidence.entryId)?.title || "Semente"}</span>
      {evidence.text}
    </blockquote>;
  }
  return <div className="space-y-3 text-sm" data-ph-no-capture>
    <p className="text-muted-foreground">Sugestões sobre a versão já salva. Nada será alterado até você aprovar e salvar. Duplicatas e temas são pistas, não conclusões.</p>
    {records && stale && <p role="alert">Esta lembrança mudou. Reabra o editor para analisar a nova versão.</p>}
    <div className="grid gap-2">
      <Button variant="outline" disabled={blocked} onClick={discover}>Analisar lembrança</Button>
      <Button variant="outline" disabled={blocked} onClick={() => {
        if (window.confirm("Atualizar o índice E5 neste dispositivo? O modelo pode baixar cerca de 135 MB; os textos ficam aqui.")) refreshAndDiscover();
      }}>Atualizar índice e analisar</Button>
      {state?.phase === "loading" && <div className="space-y-1" role="status">
        <p>{state.progress?.phase === "indexing" ? `Indexando ${state.progress.processed}/${state.progress.total}` : "Analisando ou preparando modelo local…"}</p>
        <Button variant="outline" onClick={cancel}>Cancelar</Button>
      </div>}
    </div>
    {state?.phase === "error" && <p role="alert">Não foi possível analisar. Tente novamente.</p>}
    {report && <div className="space-y-3">
      <p role="status" className="text-xs text-muted-foreground">{report.state === "ready" ? `Índice local · ${report.compared} lembranças comparadas` : "Índice semântico ausente ou desatualizado. Apenas evidências textuais; atualize o índice."}</p>
      <h3 className="font-medium">Pessoas e contextos</h3>
      {report.organization?.contexts.filter((item) => !hidden.includes(item.contextId)).map((item) => <div key={item.contextId} className="space-y-2 rounded-lg border border-border p-2">
        <p className="font-medium">{contexts.find((context) => context.id === item.contextId)?.name}</p>
        <p className="text-xs text-muted-foreground">{item.reason === "mention" ? "Nome citado no texto" : "Contexto associado a uma lembrança semelhante"}</p>
        {item.supports.map((support) => cite(support.evidence))}
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={blocked || selected.includes(item.contextId)} onClick={() => onChange([...selected, item.contextId])}>{selected.includes(item.contextId) ? "Selecionado" : "Adicionar"}</Button>
          <Button size="sm" variant="ghost" onClick={() => setHidden((items) => [...items, item.contextId])}>Dispensar</Button>
        </div>
      </div>)}
      {!report.organization?.contexts.length && <p className="text-muted-foreground">Nenhum contexto sugerido.</p>}
      <h3 className="font-medium">Possíveis duplicatas</h3>
      {report.organization?.duplicates.map((item) => <div key={item.entryId} className="space-y-1">
        <p className="text-xs">{item.reason === "same-original" ? "Recordação original idêntica" : "Trecho semanticamente próximo"}</p>
        {cite(item.evidence)}
      </div>)}
      {!report.organization?.duplicates.length && <p className="text-muted-foreground">Nenhuma candidata.</p>}
      <h3 className="font-medium">Temas nas conexões</h3>
      {report.organization?.themes.map((item) => <div key={item.term} className="space-y-1"><p className="font-medium">{item.term}</p>{item.evidence.map(cite)}</div>)}
      {!report.organization?.themes.length && <p className="text-muted-foreground">Nenhum tema recorrente encontrado.</p>}
    </div>}
  </div>;
}
