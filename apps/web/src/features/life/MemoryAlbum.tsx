import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Button } from "@rodkisten/girassol/react";
import { Images } from "lucide-react";
import { lifeDB } from "./store";
import { AssetImport } from "./AssetImport";
import { AssetCard } from "./AssetCard";
import type { AssetKind } from "./asset-domain";

const categories = [
  { id: "all", label: "Tudo" }, { id: "image", label: "Fotos" },
  { id: "video", label: "Vídeos" }, { id: "audio", label: "Áudios" },
  { id: "document", label: "Arquivos" },
] as const;
const pageSize = 24;

export function MemoryAlbum({ entryId }: { entryId?: string }) {
  const [kind, setKind] = useState<AssetKind | "all">("all");
  const [limit, setLimit] = useState(pageSize);
  const result = useLiveQuery(async () => {
    const db = lifeDB();
    const base = entryId ? db.assets.where("entryId").equals(entryId)
      : kind === "all" ? db.assets.toCollection() : db.assets.where("kind").equals(kind);
    const query = entryId && kind !== "all" ? base.filter((asset) => asset.kind === kind) : base;
    const [count, assets] = await Promise.all([query.clone().count(), query.clone().limit(limit).toArray()]);
    return { count, assets };
  }, [entryId, kind, limit]);
  return (
    <section className="min-w-0 space-y-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-serif text-2xl tracking-tight">{entryId ? "Mídias da lembrança" : "Meu acervo"}</h2>
        {result && <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{result.count} {result.count === 1 ? "arquivo" : "arquivos"}</span>}
      </div>
      {entryId && <AssetImport entryId={entryId} />}
      <div aria-label="Tipos de mídia" className="flex gap-1.5 overflow-x-auto pb-1">
        {categories.map((item) => <Button key={item.id} variant={kind === item.id ? "default" : "outline"} className="min-h-11 shrink-0 rounded-full px-3"
          aria-pressed={kind === item.id} onClick={() => { setKind(item.id); setLimit(pageSize); }}>{item.label}</Button>)}
      </div>
      {!result && <p role="status" className="py-4 text-sm text-muted-foreground">Abrindo arquivos…</p>}
      {result?.count === 0 && <div className="space-y-2 rounded-2xl border border-dashed border-border p-6 text-center">
        <Images aria-hidden="true" className="mx-auto size-7 text-muted-foreground" />
        <p className="font-medium">Nenhuma mídia {kind === "all" ? "guardada" : "deste tipo"}</p>
        <p className="text-xs text-muted-foreground">{entryId ? "Adicione fotos, vídeos ou uma gravação." : "As mídias das suas lembranças aparecem aqui."}</p>
      </div>}
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        {result?.assets.map((asset) => <AssetCard key={asset.id} asset={asset} />)}
      </div>
      {result && result.count > limit && <Button variant="outline" className="min-h-11 w-full" onClick={() => setLimit((value) => value + pageSize)}>Mostrar mais arquivos</Button>}
    </section>
  );
}
