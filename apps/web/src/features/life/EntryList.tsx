import { useMemo, useState } from "react";
import { Button } from "@rodkisten/girassol/react";
import { CalendarDays, ChevronRight, FileText, Image as ImageIcon, Mic, Search, Video, X } from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";
import { lifeDB, type LifeEntry } from "./store";
import type { LifeContext } from "./context-domain";
import type { LifeAsset } from "./asset-domain";
import { useAssetUrl } from "./useAssetUrl";
import { filterMemories, groupMemories, memoryDate, memoryTitle, memoryYear } from "./life-timeline";

const pageSize = 24;

function ImageThumbnail({ asset }: { asset: LifeAsset }) {
  const url = useAssetUrl(asset.blob);
  const [failed, setFailed] = useState(false);
  return url && !failed
    ? <img src={url} alt={asset.name} loading="lazy" decoding="async" onError={() => setFailed(true)} className="h-full w-full object-cover" />
    : <ImageIcon aria-hidden="true" className="size-5 text-muted-foreground" />;
}

function MediaStrip({ entryId }: { entryId: string }) {
  const media = useLiveQuery(async () => {
    const query = lifeDB().assets.where("entryId").equals(entryId);
    const [count, previews] = await Promise.all([query.clone().count(), query.clone().limit(3).toArray()]);
    return { count, previews };
  }, [entryId]);
  if (!media?.count) return null;
  return (
    <div className="flex min-w-0 items-center gap-2 pt-1">
      {media.previews.map((asset) => (
        <div key={asset.id} className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border/60 bg-muted/60">
          {asset.kind === "image" ? <ImageThumbnail asset={asset} /> :
            asset.kind === "audio" ? <Mic aria-hidden="true" className="size-5 text-muted-foreground" /> :
            asset.kind === "video" ? <Video aria-hidden="true" className="size-5 text-muted-foreground" /> :
            <FileText aria-hidden="true" className="size-5 text-muted-foreground" />}
        </div>
      ))}
      <span className="min-w-0 text-xs text-muted-foreground">{media.count} {media.count === 1 ? "arquivo" : "arquivos"}</span>
    </div>
  );
}

function MemoryRow({ entry, contexts, onSelect }: {
  entry: LifeEntry; contexts: LifeContext[]; onSelect: (entry: LifeEntry) => void;
}) {
  const labels = contexts.filter((item) => entry.contextIds?.includes(item.id));
  const title = memoryTitle(entry);
  const excerpt = entry.narrative || (entry.title ? entry.original : "");
  return (
    <button type="button" onClick={() => onSelect(entry)}
      className="group relative block w-full min-w-0 rounded-2xl border border-border/70 bg-card/85 p-4 text-left outline-none transition-colors hover:border-primary/45 focus-visible:ring-2 focus-visible:ring-ring active:bg-accent/50">
      <div className="flex min-w-0 items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-muted-foreground">{memoryDate(entry.temporal)}</p>
          <h3 className="mt-1 line-clamp-3 break-words font-serif text-xl font-medium leading-snug tracking-tight">{title}</h3>
        </div>
        <ChevronRight aria-hidden="true" className="mt-1 size-4 shrink-0 text-muted-foreground" />
      </div>
      {excerpt && <p className="mt-2 line-clamp-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground">{excerpt}</p>}
      {labels.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">
        {labels.slice(0, 3).map((item) => <span key={item.id} className="max-w-full truncate rounded-full bg-muted px-2.5 py-1 text-xs">{item.name}</span>)}
        {labels.length > 3 && <span className="self-center text-xs text-muted-foreground">+{labels.length - 3}</span>}
      </div>}
      <MediaStrip entryId={entry.id} />
    </button>
  );
}

export function EntryList({ entries, contexts, inbox, onSelect, onCapture, title, scoped = false }: {
  entries: LifeEntry[] | undefined;
  contexts: LifeContext[];
  inbox: boolean;
  onSelect: (entry: LifeEntry) => void;
  onCapture: () => void;
  title?: string;
  scoped?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [year, setYear] = useState("all");
  const [contextId, setContextId] = useState("");
  const [limit, setLimit] = useState(pageSize);
  const years = useMemo(() => [...new Set((entries ?? []).map(memoryYear).filter(Boolean))].sort().reverse(), [entries]);
  const filtered = useMemo(() => filterMemories(entries ?? [], contexts, query, year, contextId, inbox), [entries, contexts, query, year, contextId, inbox]);
  const groups = groupMemories(filtered.slice(0, limit), inbox);
  const activeFilter = Boolean(query || year !== "all" || contextId);
  function reset() { setQuery(""); setYear("all"); setContextId(""); setLimit(pageSize); }
  return (
    <section className="min-w-0 space-y-5">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-serif text-2xl tracking-tight">{title ?? (inbox ? "Sementes" : "Minha timeline")}</h2>
        {entries && <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{filtered.length} {filtered.length === 1 ? "lembrança" : "lembranças"}</span>}
      </div>
      <div className="space-y-2">
        <label className="flex min-h-12 items-center gap-2 rounded-xl border border-border/70 bg-card px-3 focus-within:ring-2 focus-within:ring-ring">
          <Search aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          <input aria-label="Buscar lembranças" type="search" value={query} placeholder="Buscar na sua história"
            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
            onChange={(event) => { setQuery(event.target.value); setLimit(pageSize); }} />
          {query && <button type="button" aria-label="Limpar busca" onClick={() => setQuery("")} className="flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground"><X className="size-4" /></button>}
        </label>
        <div className={scoped ? "grid gap-2" : "grid grid-cols-2 gap-2"}>
          <select aria-label="Filtrar por ano" value={year} onChange={(event) => { setYear(event.target.value); setLimit(pageSize); }}
            className="min-h-11 min-w-0 rounded-xl border border-border/70 bg-card px-2 text-base">
            <option value="all">Todos os anos</option>
            {years.map((value) => <option key={value} value={value}>{value}</option>)}
            <option value="">Sem data</option>
          </select>
          {!scoped && <select aria-label="Filtrar por pessoa ou capítulo" value={contextId} onChange={(event) => { setContextId(event.target.value); setLimit(pageSize); }}
            className="min-h-11 min-w-0 rounded-xl border border-border/70 bg-card px-2 text-base">
            <option value="">Todos os contextos</option>
            {contexts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>}
        </div>
      </div>
      {!entries && <p role="status" className="py-8 text-center text-sm text-muted-foreground">Abrindo suas lembranças…</p>}
      {entries && filtered.length === 0 && <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border p-7 text-center">
        <CalendarDays aria-hidden="true" className="size-8 text-muted-foreground" />
        <p className="font-serif text-xl">{activeFilter ? "Nenhuma lembrança encontrada" : scoped ? "Nenhuma lembrança vinculada" : inbox ? "Nenhuma semente por organizar" : "Sua história ainda está começando"}</p>
        <p className="text-sm text-muted-foreground">{activeFilter ? "Experimente outra palavra ou período." : "Guarde uma lembrança, mesmo sem saber a data."}</p>
        <Button variant="outline" onClick={activeFilter ? reset : onCapture}>{activeFilter ? "Limpar filtros" : "Guardar lembrança"}</Button>
      </div>}
      {groups.map(([group, records]) => (
        <section key={group} className="space-y-3">
          <h3 className="font-serif text-xl font-medium text-muted-foreground">{group}</h3>
          <div className="space-y-3 border-l border-border/70 pl-3 sm:pl-5">
            {records.map((entry) => <div key={entry.id} className="relative">
              <span aria-hidden="true" className="absolute -left-[17px] top-6 size-2 rounded-full bg-primary ring-4 ring-background sm:-left-[25px]" />
              <MemoryRow entry={entry} contexts={contexts} onSelect={onSelect} />
            </div>)}
          </div>
        </section>
      ))}
      {filtered.length > limit && <Button variant="outline" className="w-full min-h-11" onClick={() => setLimit((value) => value + pageSize)}>Mostrar mais lembranças</Button>}
    </section>
  );
}
