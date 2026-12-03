import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  Activity, ArrowUpRight, Check, ChevronDown, Clock3, Copy, Database,
  FileJson2, Filter, RefreshCw, Search, ShieldCheck, WifiOff,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';
import { isPreview } from '../utils/preview';

type Source = 'google_my_activity' | 'youtube_history';
type ActivityRecord = {
  id: string; source: Source; product: string; detail: string;
  observedAt: string; receivedAt: string; url: string; device: string | null;
};
type CaptureLog = {
  id: string; eventId: string; activityId: string; status: 'accepted' | 'duplicate';
  source: Source; receivedAt: string; device: string | null; product: string | null; detail: string | null;
};
type Overview = {
  total: number; last24Hours: number; duplicatesLogged: number; lastSync: string | null;
  last7Days: { day: string; count: number }[];
  logs: CaptureLog[]; products: { product: string; count: number }[];
};
type Page = { items: ActivityRecord[]; nextCursor: string | null };
const labels: Record<Source,string> = { google_my_activity: 'Google My Activity', youtube_history: 'YouTube' };
const dateTime = (value: string) => new Date(value).toLocaleString('pt-BR', { dateStyle: 'medium', timeStyle: 'short' });
const number = (value: number) => new Intl.NumberFormat('pt-BR').format(value);

async function readActivity<T>(path: string): Promise<T> {
  const response = await fetch(path, { credentials: 'same-origin', cache: 'no-store' });
  if (!response.ok) throw new Error(response.status === 401
    ? 'Sua sessão expirou. Entre novamente no Jardim.'
    : 'Não foi possível carregar as capturas (HTTP ' + response.status + ').');
  return response.json() as Promise<T>;
}

function Metric({ icon: Icon, label, value, note }: {
  icon: typeof Activity; label: string; value: string; note: string;
}) {
  return <Card className="gap-3 rounded-2xl border-border/70 bg-card/90 py-4 shadow-none">
    <CardContent className="space-y-2 px-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">{label}</span>
        <Icon className="size-4 text-primary" aria-hidden="true" />
      </div>
      <p className="jardim-editorial text-3xl tabular-nums">{value}</p>
      <p className="text-[11px] text-muted-foreground">{note}</p>
    </CardContent>
  </Card>;
}

function ActivityEntry({ item }: { item: ActivityRecord }) {
  const [copied, setCopied] = useState(false);
  const payload = JSON.stringify(item, null, 2);
  return <article className="rounded-2xl border border-border/70 bg-card p-3 shadow-sm sm:p-4">
    <div className="flex items-start gap-3">
      <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
        {item.source === 'youtube_history' ? <Activity className="size-5" /> : <Search className="size-5" />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center gap-2 text-[11px] text-muted-foreground">
          <span className="truncate">{item.product}</span><span aria-hidden="true">·</span>
          <time className="shrink-0" dateTime={item.observedAt}>{dateTime(item.observedAt)}</time>
        </div>
        <p className="line-clamp-2 break-words text-sm font-medium leading-snug">{item.detail}</p>
        <details className="group mt-2">
          <summary className="flex cursor-pointer list-none items-center gap-1 text-xs text-primary select-none">
            Detalhes <ChevronDown className="size-3 transition-transform group-open:rotate-180" />
          </summary>
          <div className="mt-3 space-y-2 rounded-xl bg-muted/60 p-3 text-xs">
            <p><span className="text-muted-foreground">Origem: </span>{labels[item.source]}</p>
            <p><span className="text-muted-foreground">Dispositivo: </span>{item.device || 'Desconhecido'}</p>
            <p><span className="text-muted-foreground">Recebido: </span>{dateTime(item.receivedAt)}</p>
            <a className="inline-flex max-w-full items-center gap-1 break-all text-primary underline underline-offset-2"
              href={item.url} target="_blank" rel="noopener noreferrer">
              Abrir endereço <ArrowUpRight className="size-3 shrink-0" />
            </a>
            <pre className="max-h-40 overflow-auto rounded-lg bg-background p-2 text-[11px] whitespace-pre-wrap break-all">{payload}</pre>
            <Button size="xs" variant="outline" onClick={() => void navigator.clipboard.writeText(payload).then(() => setCopied(true))}>
              {copied ? <Check /> : <Copy />}{copied ? 'Copiado' : 'Copiar JSON'}
            </Button>
          </div>
        </details>
      </div>
    </div>
  </article>;
}

function RecentCaptures({ logs }: { logs: CaptureLog[] }) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? logs : logs.slice(0, 6);
  return <section className="space-y-3" aria-label="Logs das últimas capturas">
    <div className="flex items-end justify-between gap-3">
      <div>
        <p className="jardim-eyebrow text-primary">Diagnóstico de ingestão</p>
        <h2 className="jardim-editorial mt-1 text-xl">Últimas capturas</h2>
      </div>
      <Badge variant="outline">{logs.length} registros recentes</Badge>
    </div>
    {logs.length === 0
      ? <p className="rounded-2xl border border-dashed border-border p-5 text-sm text-muted-foreground">Ainda não há logs de captura nesta versão.</p>
      : <div className="space-y-2">{visible.map(log =>
        <div key={log.id} className="flex items-start gap-3 rounded-xl border border-border/70 bg-card p-3">
          <span className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg ${log.status === 'accepted'
            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
            : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'}`}>
            {log.status === 'accepted' ? <Check className="size-4" /> : <Copy className="size-4" />}
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={log.status === 'accepted' ? 'secondary' : 'outline'}>
                {log.status === 'accepted' ? 'Recebido' : 'Duplicado'}
              </Badge>
              <span className="text-[11px] text-muted-foreground">{dateTime(log.receivedAt)}</span>
            </div>
            <p className="line-clamp-2 text-xs font-medium">{log.detail || labels[log.source]}</p>
            <p className="text-[11px] text-muted-foreground">{log.device || 'Dispositivo sem nome'} · {log.product || labels[log.source]}</p>
            <details>
              <summary className="cursor-pointer text-[11px] text-primary">Inspecionar log</summary>
              <pre className="mt-2 max-h-44 overflow-auto rounded-lg bg-muted p-2 text-[11px] whitespace-pre-wrap break-all">{JSON.stringify(log, null, 2)}</pre>
            </details>
          </div>
        </div>)}</div>}
    {logs.length > 6 && <Button variant="outline" className="w-full" onClick={() => setExpanded(!expanded)}>
      {expanded ? 'Mostrar menos' : 'Ver mais logs'}
    </Button>}
  </section>;
}

export function ActivityPage() {
  const navigate = useNavigate({ from: '/activity' });
  const filters = useSearch({ from: '/activity' });
  const [draft, setDraft] = useState(filters.q || '');
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => setDraft(filters.q || ''), [filters.q]);
  const overview = useQuery({
    queryKey: ['activity', 'overview'], queryFn: () => readActivity<Overview>('/v2/activity/overview'),
    enabled: !isPreview, refetchInterval: 60000, retry: 1,
  });
  const archive = useInfiniteQuery({
    queryKey: ['activity', 'archive', filters.q, filters.source, filters.product],
    initialPageParam: '',
    queryFn: ({ pageParam }) => {
      const search = new URLSearchParams({ limit: '50' });
      if (filters.q) search.set('q', filters.q);
      if (filters.source) search.set('source', filters.source);
      if (filters.product) search.set('product', filters.product);
      if (pageParam) search.set('before', pageParam);
      return readActivity<Page>('/v2/activity?' + search.toString());
    },
    getNextPageParam: page => page.nextCursor ?? undefined,
    enabled: !isPreview, retry: 1,
  });
  const items = useMemo(() => archive.data?.pages.flatMap(page => page.items) ?? [], [archive.data]);
  const virtualizer = useVirtualizer({
    count: items.length, getScrollElement: () => scrollRef.current,
    estimateSize: () => 170, overscan: 5,
  });
  const trend = useMemo(() => {
    const dates = Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setUTCDate(date.getUTCDate() - (6-index));
      return date.toISOString().slice(0,10);
    });
    const counts = new Map(overview.data?.last7Days.map(row => [row.day, row.count]) ?? []);
    return dates.map(day => ({ day, count: counts.get(day) ?? 0 }));
  }, [overview.data?.last7Days]);
  const maximum = Math.max(1, ...trend.map(day => day.count));
  const refresh = () => { void overview.refetch(); void archive.refetch(); };
  return <div className="space-y-6 pb-6">
    <header className="relative overflow-hidden rounded-[28px] border border-[var(--jardim-brand-border)] bg-[var(--jardim-brand-soft)] p-5 sm:p-7">
      <div className="absolute -right-10 -top-16 size-48 rounded-full border-[28px] border-primary/10" aria-hidden="true" />
      <div className="relative space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/70 px-3 py-1 text-[11px] font-medium text-foreground">
          <ShieldCheck className="size-3.5 text-primary" /> Arquivo privado · separado da timeline
        </div>
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="jardim-eyebrow text-primary">Observatório digital</p>
            <h1 className="jardim-editorial mt-1 text-3xl leading-tight sm:text-4xl">Sua atividade,<br/>à vista.</h1>
          </div>
          <Button variant="outline" size="icon" aria-label="Atualizar capturas" onClick={refresh} disabled={isPreview || overview.isFetching || archive.isFetching}>
            <RefreshCw className={`size-4 ${overview.isFetching || archive.isFetching ? 'animate-spin' : ''}`} />
          </Button>
        </div>
        <p className="max-w-md text-sm text-muted-foreground">Buscas, páginas e histórico capturados pelo Jardim. Revise o que chegou, de onde veio e o que foi descartado como duplicado.</p>
      </div>
    </header>
    {isPreview && <div role="status" className="rounded-xl border border-border bg-muted p-4 text-sm">
      Preview de interface. As capturas privadas são exibidas somente no Jardim autenticado em produção.
    </div>}
    {(overview.error || archive.error) && <div role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/50 bg-destructive/5 p-4 text-sm text-destructive">
      <WifiOff className="mt-0.5 size-4 shrink-0" /> {overview.error?.message || archive.error?.message}
    </div>}
    <section className="grid grid-cols-2 gap-3" aria-label="Resumo da captura">
      <Metric icon={Database} label="Atividades arquivadas" value={number(overview.data?.total ?? 0)} note="Registros únicos armazenados" />
      <Metric icon={Activity} label="Últimas 24 horas" value={number(overview.data?.last24Hours ?? 0)} note="Novos eventos recebidos" />
      <Metric icon={Copy} label="Duplicações detectadas" value={number(overview.data?.duplicatesLogged ?? 0)} note="Nas capturas com logs" />
      <Metric icon={Clock3} label="Última sincronização" value={overview.data?.lastSync ? dateTime(overview.data.lastSync).split(' ').slice(-2).join(' ') : '—'}
        note={overview.data?.lastSync ? dateTime(overview.data.lastSync) : 'Nenhuma captura confirmada'} />
    </section>
    <Card className="gap-3 rounded-2xl py-5 shadow-none">
      <CardContent className="space-y-4 px-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="jardim-eyebrow text-primary">Movimento do arquivo</p>
            <h2 className="jardim-editorial mt-1 text-xl">Últimos 7 dias</h2>
          </div>
          <Badge variant="outline">UTC</Badge>
        </div>
        <div className="grid h-32 grid-cols-7 items-end gap-2" role="img" aria-label="Gráfico de atividades por dia">
          {trend.map(row => <div key={row.day} className="flex h-full flex-col items-center justify-end gap-2">
            <span className="text-[10px] tabular-nums text-muted-foreground">{row.count || ''}</span>
            <div className="w-full max-w-9 rounded-t-lg bg-primary/80 transition-[height]" style={{height: Math.max(4, 88*row.count/maximum)+'px'}} />
            <span className="text-[10px] text-muted-foreground">{new Date(row.day+'T12:00:00Z').toLocaleDateString('pt-BR',{weekday:'short',timeZone:'UTC'}).replace('.','')}</span>
          </div>)}
        </div>
      </CardContent>
    </Card>
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="jardim-eyebrow text-primary">Histórico consultável</p>
          <h2 className="jardim-editorial mt-1 text-xl">Atividades</h2>
        </div>
        <span className="text-xs text-muted-foreground">{number(items.length)} carregadas</span>
      </div>
      <form className="flex gap-2" onSubmit={event => {
        event.preventDefault();
        void navigate({ search: old => ({...old, q: draft.trim().slice(0,100) || undefined}) });
      }}>
        <label className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <span className="sr-only">Buscar atividades</span>
          <input className="h-11 w-full rounded-xl border border-border bg-card pl-10 pr-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-primary sm:text-sm"
            placeholder="Pesquisar no histórico" value={draft} onChange={e => setDraft(e.target.value)} maxLength={100} />
        </label>
        <Button className="h-11 rounded-xl" type="submit">Buscar</Button>
      </form>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex items-center gap-2 rounded-xl border border-border bg-card px-3">
          <Filter className="size-4 shrink-0 text-muted-foreground" />
          <span className="sr-only">Filtrar origem</span>
          <select className="h-11 min-w-0 w-full bg-transparent text-base outline-none sm:text-sm"
            value={filters.source || ''} onChange={e => void navigate({search: old => ({...old,source: e.target.value as Source || undefined})})}>
            <option value="">Todas as origens</option>
            <option value="google_my_activity">Google My Activity</option>
            <option value="youtube_history">YouTube</option>
          </select>
        </label>
        <label className="flex items-center gap-2 rounded-xl border border-border bg-card px-3">
          <Database className="size-4 shrink-0 text-muted-foreground" />
          <span className="sr-only">Filtrar produto</span>
          <select className="h-11 min-w-0 w-full bg-transparent text-base outline-none sm:text-sm"
            value={filters.product || ''} onChange={e => void navigate({search: old => ({...old,product: e.target.value || undefined})})}>
            <option value="">Todos os produtos</option>
            {(overview.data?.products ?? []).map(row => <option value={row.product} key={row.product}>{row.product} ({row.count})</option>)}
          </select>
        </label>
      </div>
      {archive.isPending && !isPreview
        ? <p className="rounded-xl bg-muted p-5 text-sm text-muted-foreground">Consultando arquivo privado…</p>
        : items.length === 0
          ? <div className="rounded-2xl border border-dashed border-border p-8 text-center">
              <FileJson2 className="mx-auto mb-3 size-7 text-muted-foreground" />
              <p className="font-medium">Nenhuma atividade encontrada</p>
              <p className="mt-1 text-sm text-muted-foreground">A captura pode ainda não ter sincronizado ou os filtros estão muito restritos.</p>
            </div>
          : <div ref={scrollRef} className="max-h-[58dvh] min-h-40 overflow-y-auto overscroll-contain rounded-2xl" aria-label="Lista de atividades">
              <div className="relative w-full" style={{height: virtualizer.getTotalSize()}}>
                {virtualizer.getVirtualItems().map(virtual => {
                  const item=items[virtual.index];
                  return <div key={item.id} data-index={virtual.index} ref={virtualizer.measureElement}
                    className="absolute left-0 top-0 w-full pb-2"
                    style={{transform:`translateY(${virtual.start}px)`}}>
                    <ActivityEntry item={item} />
                  </div>;
                })}
              </div>
            </div>}
      {archive.hasNextPage && <Button variant="outline" className="w-full" disabled={archive.isFetchingNextPage} onClick={() => void archive.fetchNextPage()}>
        {archive.isFetchingNextPage ? 'Carregando…' : 'Carregar mais atividades'} <ChevronDown className="size-4" />
      </Button>}
    </section>
    <RecentCaptures logs={overview.data?.logs ?? []} />
    <footer className="flex items-start gap-2 rounded-xl border border-border bg-muted/40 p-4 text-xs text-muted-foreground">
      <ShieldCheck className="mt-0.5 size-4 shrink-0" />
      <p>Este arquivo é privado e não é publicado automaticamente na timeline. Os logs registram recebimentos e duplicações sem guardar tokens de dispositivo. Capturas antigas não são excluídas.</p>
    </footer>
  </div>;
}
