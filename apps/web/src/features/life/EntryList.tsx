import { useDeferredValue, useMemo, useState } from "react";
import { Button } from "@rodkisten/girassol/react";
import { CalendarDays, ChevronRight, FileText, Mic, Pencil, Search, Video, X } from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";
import { lifeDB, type LifeEntry } from "./store";
import type { LifeContext } from "./context-domain";
import { LocalPhotoTile } from "./AssetCard";
import { SeedOrganizer } from "./SeedOrganizer";
import { LifeLoading } from "./LifeReadState";
import { useNearViewport } from "./useNearViewport";
import { useLifeViewState } from "./life-view-state";
import { liquidGlassInteractive } from "../../app/liquid-glass";
import { filterMemories, groupMemories, memoryDate, memoryTitle } from "./life-timeline";
import { useOfflineSearch } from "./intelligence/use-offline-search";

import { PeriodNavigator } from "./PeriodNavigator";
import { allPeriods, matchesPeriod, periodGroups, type PeriodGranularity } from "./life-periods";

const pageSize = 24;

function LoadedMediaStrip({ entryId, mosaic, editorial }: { entryId: string; mosaic: boolean; editorial: boolean }) {
  const media = useLiveQuery(async () => {
    try {
      const query = lifeDB().assets.where("entryId").equals(entryId);
      const [count, photos] = await Promise.all([
        query.clone().count(),
        query.clone().filter((asset) => asset.kind === "image").limit(mosaic || editorial ? 1 : 3).toArray(),
      ]);
      const previews = photos.length ? photos : await query.clone().limit(mosaic ? 1 : 3).toArray();
      return { count, previews };
    } catch { return null; }
  }, [entryId, mosaic, editorial]);
  if (!media?.count) return null;
  const first = media.previews[0];
  if (first?.kind === "image" && (editorial || mosaic)) {
    return (
      <div className="mt-3 space-y-1.5">
        <div className={"relative overflow-hidden rounded-xl bg-muted/50 " + (mosaic ? "aspect-square" : "aspect-[16/10]")}>
          <LocalPhotoTile asset={first} />
        </div>
        <p className="text-xs text-muted-foreground">{media.count} {media.count === 1 ? "arquivo" : "arquivos"}</p>
      </div>
    );
  }
  return (
    <div className="mt-3 flex min-w-0 flex-wrap items-center gap-1.5">
      {media.previews.map((asset) => (
        <div key={asset.id} className="relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border/60 bg-muted/60">
          {asset.kind === "image" ? <LocalPhotoTile asset={asset} /> :
            asset.kind === "audio" ? <Mic aria-hidden="true" className="size-5 text-muted-foreground" /> :
            asset.kind === "video" ? <Video aria-hidden="true" className="size-5 text-muted-foreground" /> :
            <FileText aria-hidden="true" className="size-5 text-muted-foreground" />}
        </div>
      ))}
      <span className="min-w-0 text-xs text-muted-foreground">{media.count} {media.count === 1 ? "arquivo" : "arquivos"}</span>
    </div>
  );
}

function MediaStrip({ entryId, mosaic, editorial }: { entryId: string; mosaic: boolean; editorial: boolean }) {
  const { ref, near } = useNearViewport(true);
  return <div ref={ref} className="min-h-px min-w-0">{near && <LoadedMediaStrip entryId={entryId} mosaic={mosaic} editorial={editorial} />}</div>;
}

function MemoryRow({ entry, contexts, onSelect, mosaic, mixed }: {
  entry: LifeEntry; contexts: LifeContext[]; onSelect: (entry: LifeEntry) => void; mosaic: boolean; mixed: boolean;
}) {
  const labels = contexts.filter((item) => entry.contextIds?.includes(item.id));
  const title = memoryTitle(entry);
  const excerpt = entry.narrative || (entry.title ? entry.original : "");
  return (
    <button type="button" onClick={() => onSelect(entry)}
      className={liquidGlassInteractive + " group relative block w-full min-w-0 rounded-2xl border border-border/70 bg-card/85 p-3 text-left outline-none hover:border-primary/45 focus-visible:ring-2 focus-visible:ring-ring active:bg-accent/50"}>
      <div className="flex min-w-0 items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-muted-foreground">{entry.temporal.precision === "unknown" ? "Sem data" : memoryDate(entry.temporal)}{mixed ? entry.kind === "seed" ? " · Semente" : " · Evento" : ""}</p>
          <h3 className={mosaic ? "mt-1 line-clamp-3 break-words font-medium leading-snug" : entry.kind === "event" ? "mt-1 line-clamp-3 break-words font-serif text-xl leading-tight tracking-tight" : "mt-1 line-clamp-3 break-words text-base font-semibold leading-snug"}>{title}</h3>
        </div>
        <ChevronRight aria-hidden="true" className="mt-1 size-4 shrink-0 text-muted-foreground" />
      </div>
      {excerpt && !mosaic && <p className="mt-2 line-clamp-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground">{excerpt}</p>}
      {!mosaic && labels.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">
        {labels.slice(0, 3).map((item) => <span key={item.id} className="max-w-full truncate rounded-full bg-muted px-2.5 py-1 text-xs">{item.name}</span>)}
        {labels.length > 3 && <span className="self-center text-xs text-muted-foreground">+{labels.length - 3}</span>}
      </div>}
      <MediaStrip entryId={entry.id} mosaic={mosaic} editorial={entry.kind === "event" && !mixed} />
    </button>
  );
}

export function EntryList({ entries, contexts, inbox, onSelect, onCapture, title, scoped = false, mixed = false }: {
  entries: LifeEntry[] | undefined;
  contexts: LifeContext[];
  inbox: boolean;
  onSelect: (entry: LifeEntry) => void;
  onCapture: () => void;
  title?: string;
  scoped?: boolean;
  mixed?: boolean;
}) {
  const [organizing, setOrganizing] = useState<LifeEntry>();
  const scope = inbox ? "seeds" : mixed ? "search" : "events";
  const [query, setQuery] = useLifeViewState(scope + ":query", "");
  const [period, setPeriod] = useLifeViewState(scope + ":period", allPeriods);
  const [granularity, setGranularity] = useLifeViewState<PeriodGranularity>(scope + ":granularity", "year");
  const [mosaic, setMosaic] = useLifeViewState(scope + ":mosaic", false);
  const [contextId, setContextId] = useLifeViewState(scope + ":context", "");
  const [organization, setOrganization] = useLifeViewState<"all" | "undated" | "unlinked">(scope + ":organization", "all");
  const [limit, setLimit] = useLifeViewState(scope + ":limit", pageSize);
  const deferredQuery = useDeferredValue(query);
  const searching = Boolean(deferredQuery.trim());
  const searchResult = useOfflineSearch(entries, contexts, deferredQuery);
  const hits = searchResult?.hits;
  const evidence = useMemo(() => new Map(hits?.map((hit) => [hit.entryId, hit.evidence[0]])), [hits]);
  const filtered = useMemo(() => {
    const existing = new Set(contexts.map((context) => context.id));
    const eligible = filterMemories(entries ?? [], contexts, "", "all", contextId, inbox)
      .filter((entry) => matchesPeriod(entry, period))
      .filter((entry) => organization === "all" ||
        (organization === "undated" ? entry.temporal.precision === "unknown" :
          !(entry.contextIds ?? []).some((id) => existing.has(id))));
    if (!searching) return eligible;
    const byId = new Map(eligible.map((entry) => [entry.id, entry]));
    return (hits ?? []).flatMap((hit) => {
      const entry = byId.get(hit.entryId);
      return entry ? [entry] : [];
    });
  }, [entries, contexts, searching, hits, period, contextId, inbox, organization]);
  const totals = useMemo(() => new Map(periodGroups(filtered, granularity).map((group) => [group.label, group.entries.length])), [filtered, granularity]);
  const groups = useMemo(() => searching
    ? (filtered.length ? [{ label: "Resultados por relevância", entries: filtered.slice(0, limit) }] : [])
    : inbox
    ? groupMemories(filtered.slice(0, limit), true).map(([label, records]) => ({ label, entries: records }))
    : periodGroups(filtered.slice(0, limit), granularity), [filtered, granularity, inbox, limit, searching]);
  const activeFilter = Boolean(query || Object.values(period).some((value) => value !== "all") || contextId || organization !== "all");
  function reset() { setQuery(""); setPeriod(allPeriods); setContextId(""); setOrganization("all"); setLimit(pageSize); }
  return (
    <section className="min-w-0 space-y-4" aria-busy={query !== deferredQuery || (searching && !hits)}>
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-serif text-2xl tracking-tight">{title ?? (inbox ? "Sementes" : "Minha timeline")}</h2>
        {entries && <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{searching && hits?.length === 10000 ? "Até " : ""}{filtered.length} {filtered.length === 1 ? "lembrança" : "lembranças"}</span>}
      </div>
      <div className="space-y-2">
        <label className="flex min-h-12 items-center gap-2 rounded-xl border border-border/70 bg-card px-3 focus-within:ring-2 focus-within:ring-ring">
          <Search aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          <input aria-label="Buscar lembranças" type="search" maxLength={300} value={query} placeholder="Buscar na sua história"
            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
            onChange={(event) => { setQuery(event.target.value); setLimit(pageSize); }} />
          {query && <button type="button" aria-label="Limpar busca" onClick={() => { setQuery(""); setLimit(pageSize); }} className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground"><X className="size-4" /></button>}
        </label>
        {!scoped && contexts.length > 0 && <select aria-label="Filtrar por pessoa ou capítulo" value={contextId} onChange={(event) => { setContextId(event.target.value); setLimit(pageSize); }}
            className="min-h-11 w-full min-w-0 rounded-xl border border-border/70 bg-card px-2 text-base">
            <option value="">Todos os contextos</option>
            {contexts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>}
      </div>
      {!scoped && <div className="flex flex-wrap items-center gap-1.5" aria-label="Organização das lembranças">
        {([{ id: "all", label: "Todas" }, { id: "undated", label: "Sem data" }, { id: "unlinked", label: "Sem contexto" }] as const).map((item) =>
          <Button key={item.id} variant={organization === item.id ? "default" : "outline"} aria-pressed={organization === item.id}
            className="min-h-11 rounded-full px-3 text-xs" onClick={() => { setOrganization(item.id); setLimit(pageSize); }}>{item.label}</Button>)}
        {activeFilter && <Button variant="ghost" className="ml-auto min-h-11 text-xs" onClick={reset}>Limpar filtros</Button>}
      </div>}
      {inbox && entries?.some((entry) => entry.temporal.precision !== "unknown") && <details className="rounded-xl border border-border/60 p-2"><summary className="min-h-10 cursor-pointer py-2 text-sm">Filtrar por período</summary><PeriodNavigator entries={entries} filter={period} onFilter={(value) => { setPeriod(value); setLimit(pageSize); }} granularity={granularity} onGranularity={setGranularity} mosaic={mosaic} onMosaic={setMosaic} /></details>}
      {!inbox && entries && entries.length > 0 && <PeriodNavigator entries={entries} filter={period} onFilter={(value) => { setPeriod(value); setLimit(pageSize); }} granularity={granularity}
        onGranularity={setGranularity} mosaic={mosaic} onMosaic={setMosaic} />}
      {!entries && <LifeLoading label="Abrindo suas lembranças…" />}
      {organizing && <SeedOrganizer key={organizing.id} entry={organizing} onClose={() => setOrganizing(undefined)} />}
      {searchResult?.failed && <p role="alert" className="text-sm text-muted-foreground">Não foi possível atualizar o índice local. Limpe a busca e tente novamente.</p>}
      {entries && searching && !hits && <LifeLoading label="Atualizando busca local…" />}
      {entries && (!searching || hits) && !searchResult?.failed && filtered.length === 0 && <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border p-7 text-center">
        <CalendarDays aria-hidden="true" className="size-8 text-muted-foreground" />
        <p className="font-serif text-xl">{activeFilter ? "Nenhuma lembrança encontrada" : scoped ? "Nenhuma lembrança vinculada" : inbox ? "Nenhuma semente por organizar" : "Sua história ainda está começando"}</p>
        <p className="text-sm text-muted-foreground">{activeFilter ? "Experimente outra palavra ou período." : "Guarde uma lembrança, mesmo sem saber a data."}</p>
        <Button variant="outline" onClick={activeFilter ? reset : onCapture}>{activeFilter ? "Limpar filtros" : "Guardar lembrança"}</Button>
      </div>}
      {groups.map(({ label: group, entries: records }) => (
        <section key={group} className="space-y-3">
          <div className="flex items-baseline justify-between gap-2"><h3 className="font-serif text-2xl tracking-tight">{group}</h3>{!inbox && !searching && <span className="text-xs tabular-nums text-muted-foreground">{totals.get(group) ?? records.length}</span>}</div>
          <div className={mosaic ? "grid grid-cols-2 gap-2 sm:grid-cols-3" : inbox ? "space-y-2" : "space-y-4 border-l border-border/70 pl-3 sm:pl-5"}>
            {records.map((entry) => <div key={entry.id} className="relative">
              {!mosaic && !inbox && <span aria-hidden="true" className="absolute -left-[17px] top-6 size-2 rounded-full bg-primary ring-4 ring-background sm:-left-[25px]" />}
              <MemoryRow entry={entry} contexts={contexts} onSelect={onSelect} mosaic={mosaic} mixed={mixed} />
              {searching && evidence.get(entry.id) && <p className="mt-1 line-clamp-2 break-words text-xs text-muted-foreground">Trecho local: {evidence.get(entry.id)?.text}</p>}
              {entry.kind === "seed" && <Button variant="ghost" className="mt-1 min-h-11 w-full justify-start text-sm text-primary" onClick={() => setOrganizing(entry)}><Pencil aria-hidden="true" className="size-4" /> Organizar</Button>}
            </div>)}
          </div>
        </section>
      ))}
      {filtered.length > limit && <Button variant="outline" className="w-full min-h-11" onClick={() => setLimit((value) => value + pageSize)}>Mostrar mais lembranças</Button>}
    </section>
  );
}
