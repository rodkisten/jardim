import './timeline-motion.css';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { TimelineRuler } from '../components/TimelineRuler';
import { TimelineCalendar } from '../components/TimelineCalendar';
import { Search, LayoutList, Rows3, Grid2X2, SlidersHorizontal, Plus, X } from 'lucide-react';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { localDay, selectMemories, sources, type Period, type Source } from '../utils/timeline';
import { attachmentIds } from '../utils/attachments';
import { extractLinks } from '../utils/link-preview';
import { useMemories } from '../hooks/useMemories';
import { MemoryList } from '../components/MemoryList';
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const periods = [['all', 'Tudo'], ['day', 'Hoje'], ['week', 'Semana'], ['month', 'Mês'], ['year', 'Ano'], ['anniversary', 'Neste dia']] as const;
export function Timeline() {
  const state = useMemories();
  const timelineRoot = useRef<HTMLDivElement>(null);
  const filters = useRef<HTMLDialogElement>(null);
  const [limit,setLimit] = useState(30);
  const search = useSearch({ from: '/timeline' });
  const navigate = useNavigate({ from: '/timeline' });
  const period: Period = periods.find(([key]) => key === search.period)?.[0] ?? 'all';
  const source = Object.keys(sources).includes(search.source ?? '') ? search.source as Source : 'all';
  const query = search.q ?? '';
  const media = search.media ?? 'all';
  const mode = search.density === 'compact' ? 'compact' : search.density === 'album' ? 'album' : 'editorial';
  const update = (patch: Partial<typeof search>, replace = false) => void navigate({ search: (old) => ({ ...old, ...patch }), replace });
  const today = localDay(new Date(), zone);
  const anchor = search.date ?? today;
  const counts = new Map<string,number>();
  for (const memory of state.memories) { const day = localDay(memory.createdAt,zone); counts.set(day,(counts.get(day)??0)+1); }
  const memories = selectMemories(state.memories, { period, source, anchor, query, timeZone: zone }).filter((memory) => {
    if (media === 'attachments') return attachmentIds(memory.body).length > 0;
    if (media === 'links') return extractLinks(memory.body).length > 0;
    return true;
  });
  if (search.sort === 'oldest') memories.reverse();
  const filterKey = JSON.stringify([search.date,search.period,search.source,search.q,search.media,search.sort]);
  useEffect(()=>setLimit(30),[filterKey]);
  const months = [...new Set(memories.map(memory=>localDay(memory.createdAt,zone).slice(0,7)))];
  const activeFilters = Number(source!=='all')+Number(media!=='all')+Number(search.sort==='oldest');
  return (
    <div ref={timelineRoot} className="jardim-timeline mx-auto max-w-3xl space-y-4">
      <header className="flex items-end justify-between gap-3"><div><p className="jardim-eyebrow text-muted-foreground">Memórias que criam raízes</p><h1 className="jardim-editorial text-4xl">Linha do tempo</h1></div><Link to="/diary" aria-label="Nova memória" className="grid size-10 place-items-center rounded-full bg-primary text-primary-foreground"><Plus className="size-5" /></Link></header>
      <TimelineCalendar anchor={anchor} today={today} counts={counts} onSelect={date=>update({date,period:'day'})} onMove={date=>update({date,period:period==='all'?'week':period})} onToday={()=>update({date:undefined,period:'day'})}/>
      <label className="flex items-center gap-2 rounded-xl border border-border bg-card px-3"><Search className="size-4 shrink-0 text-muted-foreground" /><input aria-label="Buscar memórias" placeholder="Buscar texto, título ou tag" className="min-w-0 flex-1 bg-transparent py-3 text-base outline-none" value={query} onChange={(event) => update({ q: event.target.value || undefined }, true)} /></label>
      <div className="flex gap-2 overflow-x-auto pb-1 [&>button]:shrink-0" aria-label="Período">
        {periods.map(([value, label]) => <button key={value} type="button" aria-pressed={period === value} onClick={() => update({ period: value === 'all' ? undefined : value })} className="jardim-filter">{value==='day' && anchor!==today?'Dia':label}</button>)}
      </div>
      <button type="button" onClick={()=>filters.current?.showModal()} className="flex w-full items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm"><SlidersHorizontal className="size-4"/> Filtros e ordenação {activeFilters>0 && <span className="ml-auto text-primary">{activeFilters}</span>}</button><dialog ref={filters} aria-label="Filtros e ordenação" className="timeline-sheet fixed inset-x-0 bottom-0 top-auto m-0 max-h-[80dvh] w-full max-w-none overflow-y-auto rounded-t-2xl border border-border bg-card p-4 text-foreground backdrop:bg-black/50 sm:inset-0 sm:m-auto sm:max-w-md sm:rounded-2xl"><div className="flex items-center justify-between"><h2 className="jardim-editorial text-xl">Filtros</h2><button type="button" aria-label="Fechar filtros" onClick={()=>filters.current?.close()} className="p-2"><X className="size-5"/></button></div><div className="grid grid-cols-2 gap-2 py-3">
        <label className="text-xs text-muted-foreground">Origem<select className="mt-1 block w-full rounded-md border border-border bg-card p-2 text-base text-foreground" value={source} onChange={(event) => update({ source: event.target.value })}><option value="all">Todas</option>{Object.entries(sources).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        <label className="text-xs text-muted-foreground">Conteúdo<select className="mt-1 block w-full rounded-md border border-border bg-card p-2 text-base text-foreground" value={media} onChange={(event) => update({ media: event.target.value })}><option value="all">Tudo</option><option value="attachments">Com anexos</option><option value="links">Com links</option></select></label>
        <label className="text-xs text-muted-foreground">Ordenação<select className="mt-1 block w-full rounded-md border border-border bg-card p-2 text-base text-foreground" value={search.sort ?? 'newest'} onChange={(event) => update({ sort: event.target.value })}><option value="newest">Mais recentes</option><option value="oldest">Mais antigas</option></select></label>
      </div><button type="button" onClick={()=>filters.current?.close()} className="w-full rounded-lg bg-primary p-3 text-sm font-medium text-primary-foreground">Ver memórias</button></dialog>
      <div role="group" aria-label="Visualização" style={{"--timeline-mode":mode==="editorial"?0:mode==="compact"?1:2} as CSSProperties} className="timeline-modes relative isolate grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">{([{id:'editorial',label:'Editorial',Icon:Rows3},{id:'compact',label:'Compacta',Icon:LayoutList},{id:'album',label:'Álbum',Icon:Grid2X2}] as const).map(({id,label,Icon})=><button key={id} type="button" aria-pressed={mode===id} onClick={()=>update({density:id==='editorial'?undefined:id})} className={`timeline-mode relative z-10 flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium ${mode===id?'text-foreground':'text-muted-foreground'}`}><Icon className="size-4"/>{label}</button>)}</div>
      <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-muted-foreground">{state.loading ? 'Carregando…' : memories.length + (memories.length === 1 ? ' memória' : ' memórias')}</p><button type="button" className="text-xs text-muted-foreground" onClick={() => void navigate({ search: {} })}>Limpar filtros</button><Link to="/diary" className="text-sm font-medium text-primary">Nova memória</Link></div>
      {months.length>1 && <nav aria-label="Navegar por mês" className="flex gap-2 overflow-x-auto py-1">{months.map(month=><button key={month} type="button" className="jardim-filter shrink-0" onClick={()=>update({date:month+'-01',period:'month'})}>{new Intl.DateTimeFormat('pt-BR',{month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(month+'-01T12:00:00Z'))}</button>)}</nav>}
      <TimelineRuler root={timelineRoot} months={months} onJump={month=>update({date:month+'-01',period:'month'})}/>
      <MemoryList {...state} memories={memories.slice(0,limit)} compact={mode==='compact'} mode={mode} />
      {memories.length>limit && <button type="button" className="w-full rounded-xl border border-border p-3 text-sm" onClick={()=>setLimit(old=>old+30)}>Carregar mais · {memories.length-limit} restantes</button>}
    </div>
  );
}
