import { useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Button } from "@rodkisten/girassol/react";
import { Images } from "lucide-react";
import { lifeDB } from "./store";
import { AssetImport } from "./AssetImport";
import { AssetCard } from "./AssetCard";
import { AssetViewer } from "./AssetViewer";
import type { AssetKind } from "./asset-domain";
import { useLifeViewState } from "./life-view-state";
import { LifeLoading, LifeReadError } from "./LifeReadState";

const categories = [
  { id: "all", label: "Tudo" }, { id: "image", label: "Fotos" },
  { id: "video", label: "Vídeos" }, { id: "audio", label: "Áudios" },
  { id: "document", label: "Arquivos" },
] as const;
const pageSize = 24;

export function MemoryAlbum({ entryId, entryIds, onMemory, autoOpenCapture = false }: { entryId?: string; entryIds?: readonly string[]; onMemory?: (id: string) => void; autoOpenCapture?: boolean }) {
  const [kind, setKind] = useLifeViewState<AssetKind | "all">("album:kind", "all");
  const [limit, setLimit] = useLifeViewState("album:limit", pageSize);
  const [selectedId, setSelectedId] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const grid = useRef<HTMLDivElement>(null);
  const scopeKey = JSON.stringify([entryId ?? null, entryIds ? [...entryIds].sort() : null, kind]);
  const latestRead = useLiveQuery(async () => {
    try {
    if (entryIds && entryIds.length === 0) return { ok: true as const, scopeKey, count: 0, assets: [] };
    const db = lifeDB();
    // Scoped queries never fall back to the global gallery, even for an empty context.
    const base = entryId ? db.assets.where("entryId").equals(entryId)
      : entryIds ? db.assets.where("entryId").anyOf([...entryIds])
        : db.assets.orderBy("createdAt").reverse();
    const query = kind !== "all" ? base.filter((asset) => asset.kind === kind) : base;
    const countQuery = !entryId && !entryIds && kind !== "all" ? db.assets.where("kind").equals(kind) : query.clone();
    const [count, assets] = await Promise.all([countQuery.count(), query.clone().limit(limit + 1).toArray()]);
    return { ok: true as const, scopeKey, count, assets };
    } catch { return { ok: false as const, scopeKey }; }
  }, [scopeKey, limit, attempt]);
  const read = latestRead?.scopeKey === scopeKey ? latestRead : undefined;
  const result = read?.ok ? read : undefined;
  const index = result?.assets.findIndex((asset) => asset.id === selectedId) ?? -1;
  const selected = index >= 0 ? result?.assets[index] : undefined;
  function close() { setSelectedId(undefined); requestAnimationFrame(() => grid.current?.focus()); }
  return (
    <section className="min-w-0 space-y-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="min-w-0 font-serif text-xl tracking-tight">{entryId ? "Mídias da lembrança" : entryIds ? "Acervo do contexto" : "Meu acervo"}</h2>
        {result && <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{result.count} {result.count === 1 ? "arquivo" : "arquivos"}</span>}
      </div>
      {entryId && <AssetImport entryId={entryId} autoOpen={autoOpenCapture} />}
      <div aria-label="Tipos de mídia" className="flex gap-1.5 overflow-x-auto pb-1">
        {categories.map((item) => <Button key={item.id} variant={kind === item.id ? "default" : "outline"} className="min-h-11 shrink-0 rounded-full px-3"
          aria-pressed={kind === item.id} onClick={() => { setKind(item.id); setLimit(pageSize); setSelectedId(undefined); }}>{item.label}</Button>)}
      </div>
      {read?.ok === false && <LifeReadError label="Não foi possível abrir as mídias locais." onRetry={() => setAttempt((value) => value + 1)} />}
      {!read && <LifeLoading label="Abrindo arquivos…" variant="grid" />}
      {result?.count === 0 && <div className="space-y-2 rounded-2xl border border-dashed border-border p-6 text-center">
        <Images aria-hidden="true" className="mx-auto size-7 text-muted-foreground" />
        <p className="font-medium">Nenhuma mídia {kind === "all" ? "guardada" : "deste tipo"}</p>
        <p className="text-xs text-muted-foreground">{entryId ? "Adicione fotos, vídeos ou uma gravação." : entryIds ? "As mídias das lembranças vinculadas aparecem aqui." : "As mídias das suas lembranças aparecem aqui."}</p>
      </div>}
      {selected && result && <AssetViewer asset={selected} position={index + 1} total={result.count}
        hasPrevious={index > 0} hasNext={index + 1 < result.assets.length}
        onPrevious={() => setSelectedId(result.assets[index - 1]?.id)} onNext={() => { if (index + 1 >= limit) setLimit((value) => value + pageSize); setSelectedId(result.assets[index + 1]?.id); }}
        onClose={close} onMemory={!entryId && onMemory ? () => onMemory(selected.entryId) : undefined} />}
      {selectedId && !selected && result && <p role="status" className="text-sm text-muted-foreground">Arquivo não disponível.</p>}
      <div ref={grid} tabIndex={-1} className="grid min-w-0 grid-cols-3 gap-1.5 outline-none sm:grid-cols-4">
        {result?.assets.slice(0, limit).map((asset) => <AssetCard key={asset.id} asset={asset} onSelect={() => setSelectedId(asset.id)} />)}
      </div>
      {result && result.count > limit && <Button variant="outline" className="min-h-11 w-full" onClick={() => setLimit((value) => value + pageSize)}>Mostrar mais arquivos</Button>}
    </section>
  );
}
