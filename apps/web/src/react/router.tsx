import { LayoutSortable, LayoutItem } from '../components/LayoutSortable';
import { LayoutEditToggle } from '../components/LayoutEditToggle';
import { useLayoutEditing } from '../hooks/useLayoutEditing';
import { useSurfaceLayout, reorderSurface } from '../hooks/useSurfaceLayout';
import { useState } from 'react';
import { useModules, moduleForPath } from '../hooks/useModules';
import { SyncStatus } from '../components/SyncStatus';
import { Home } from '../pages/Home';
import { JardimCommand } from '../components/JardimCommand';
import { SurfaceLoading } from '../components/SurfaceState';
import {
  createRootRoute,
  createRoute,
  createRouter,
  Link,
  Outlet,
  useRouterState,
  useNavigate,
  useSearch,
  createHashHistory,
  lazyRouteComponent,
} from '@tanstack/react-router';
import {
  House,
  ChartNoAxesCombined,
  CalendarDays,
  BookOpen,
  Layers,
  LibraryBig,
  Flower2,
  Settings,
  Cross,
  Inbox as InboxIcon,
  Plus,
  Compass,
  MoonStar,
  Heart,
} from 'lucide-react';
const items = [
  { to: '/', label: 'Hoje', icon: House },
  { to: '/timeline', label: 'Timeline', icon: CalendarDays },
  { to: '/diary', label: 'Diário', icon: BookOpen },
  { to: '/capsules', label: 'Cápsulas', icon: Layers },
  { to: '/faith', label: 'Fé', icon: Cross },
  { to: '/acervo', label: 'Acervo', icon: LibraryBig },
] as const;
function Shell() {
  const preferences = useModules();
  const editing = useLayoutEditing();
  const order = useSurfaceLayout('navigation');
  const [layoutError, setLayoutError] = useState('');
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const active = moduleForPath(pathname);
  const exploring = useSearch({
    from: '__root__',
    select: (search) => search.overlay === 'modules',
  });
  const navigate = useNavigate();
  const toggleExplorer = () =>
    void navigate({
      to: '.',
      search: (old) => ({ ...old, overlay: exploring ? undefined : ('modules' as const) }),
    });
  const visible = order
    .flatMap((id) => items.filter((item) => item.to === id))
    .filter((item) => {
      const module = moduleForPath(item.to);
      return !module || preferences.modules[module.id];
    });
  return (
    <div className="jardim-shell mx-auto min-h-dvh max-w-3xl">
      <header className="jardim-header flex items-center gap-2 px-4 pb-3">
        <Link to="/" aria-label="Jardim, início" className="flex items-center gap-2">
          <Flower2 className="size-6 text-primary" />
          <span className="jardim-editorial text-2xl">jardim.</span>
        </Link>
        <JardimCommand />
        {preferences.modules.insights && (
          <Link to="/insights" aria-label="Insights" className="p-2 text-muted-foreground">
            <ChartNoAxesCombined className="size-5" />
          </Link>
        )}
        <Link to="/inbox" aria-label="Inbox" className="p-2 text-muted-foreground">
          <InboxIcon className="size-5" />
        </Link>
        <Link to="/settings" aria-label="Configurações" className="p-2 text-muted-foreground">
          <Settings className="size-5" />
        </Link>
      </header>
      <main className="jardim-main px-4 py-4 sm:px-8">
        <SyncStatus />
        {editing && (
          <div className="mb-3 flex justify-end">
            <LayoutEditToggle />
          </div>
        )}
        {layoutError && <p role="alert">{layoutError}</p>}
        {active && !preferences.modules[active.id] ? (
          <section className="space-y-3 rounded-2xl border border-border p-5">
            <h1 className="jardim-editorial text-2xl">Módulo desativado</h1>
            <p className="text-sm">Seus dados continuam guardados.</p>
            <Link to="/settings" className="text-primary">
              Abrir configurações
            </Link>
          </section>
        ) : (
          <Outlet />
        )}
      </main>
      <LayoutSortable
        order={visible.map((item) => item.to)}
        onChange={(next) => {
          try {
            reorderSurface('navigation', next);
            setLayoutError('');
          } catch {
            setLayoutError('Não foi possível salvar a navegação.');
          }
        }}
      >
        <nav
          aria-label="Navegação principal"
          style={{ gridTemplateColumns: `repeat(${Math.max(1, visible.length)}, minmax(0, 1fr))` }}
          className="jardim-nav fixed grid border border-border bg-card/95 backdrop-blur-xl"
        >
          {visible.map(({ to, label, icon: Icon }) => (
            <LayoutItem
              key={to}
              id={to}
              label={label}
              enabled={editing}
              compact
              className="min-w-0"
            >
              <Link
                to={to}
                activeOptions={{ exact: to === '/', includeSearch: false }}
                activeProps={{ className: 'jardim-nav-active' }}
                inactiveProps={{ className: 'text-muted-foreground' }}
                className="jardim-nav-link flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[10px]"
              >
                <Icon className="size-5" />
                {label}
              </Link>
            </LayoutItem>
          ))}
        </nav>
      </LayoutSortable>
      {!editing && pathname !== '/diary' && preferences.modules.diary && (
        <Link
          to="/diary"
          aria-label="Criar memória"
          className="jardim-create fixed grid size-11 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg"
        >
          <Plus className="size-5" />
        </Link>
      )}
      <div className="jardim-explore fixed">
        <button
          type="button"
          aria-expanded={exploring}
          onClick={toggleExplorer}
          aria-label="Explorar módulos"
          className="grid size-11 place-items-center rounded-full border border-border bg-card text-foreground shadow-lg"
        >
          <Compass className="size-5" />
        </button>
        {exploring && (
          <div className="absolute bottom-full right-0 mb-2 w-52 space-y-1 rounded-2xl border border-border bg-card p-2 shadow-xl">
            {preferences.modules.astro && (
              <Link
                to="/astro"
                className="flex items-center gap-2 rounded-lg p-3 text-sm hover:bg-muted"
              >
                <MoonStar className="size-4 text-primary" /> Astro
              </Link>
            )}
            {preferences.modules.herbarium && (
              <Link
                to="/herbarium"
                className="flex items-center gap-2 rounded-lg p-3 text-sm hover:bg-muted"
              >
                <BookOpen className="size-4 text-primary" /> Herbário
              </Link>
            )}
            {preferences.modules.mood && (
              <Link
                to="/mood"
                className="flex items-center gap-2 rounded-lg p-3 text-sm hover:bg-muted"
              >
                <Heart className="size-4 text-primary" /> Clima interior
              </Link>
            )}
            <Link
              to="/settings"
              search={{ section: 'organization' }}
              className="flex items-center gap-2 rounded-lg p-3 text-sm hover:bg-muted"
            >
              <Settings className="size-4 text-primary" /> Organizar módulos
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
const root = createRootRoute({
  component: Shell,
  validateSearch: (search: Record<string, unknown>): { overlay?: 'command' | 'modules' } => ({
    overlay:
      search.overlay === 'command' || search.overlay === 'modules' ? search.overlay : undefined,
  }),
});
const home = createRoute({ getParentRoute: () => root, path: '/', component: Home });
const timeline = createRoute({
  getParentRoute: () => root,
  path: '/timeline',
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    period?: string;
    source?: string;
    q?: string;
    media?: string;
    sort?: string;
    density?: string;
  } => ({
    period: typeof search.period === 'string' ? search.period : undefined,
    source: typeof search.source === 'string' ? search.source : undefined,
    q: typeof search.q === 'string' ? search.q.slice(0, 500) : undefined,
    media: search.media === 'attachments' || search.media === 'links' ? search.media : undefined,
    sort: search.sort === 'oldest' ? 'oldest' : undefined,
    density: search.density === 'compact' ? 'compact' : undefined,
  }),
  component: lazyRouteComponent(() => import('../pages/Timeline'), 'Timeline'),
});
const diary = createRoute({
  getParentRoute: () => root,
  path: '/diary',
  component: lazyRouteComponent(() => import('../pages/Diary'), 'Diary'),
});
const capsules = createRoute({
  getParentRoute: () => root,
  path: '/capsules',
  validateSearch: (search: Record<string, unknown>): { month?: string; capsule?: string } => ({
    month:
      typeof search.month === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(search.month)
        ? search.month
        : undefined,
    capsule: typeof search.capsule === 'string' ? search.capsule : undefined,
  }),
  component: lazyRouteComponent(() => import('../pages/Capsules'), 'Capsules'),
});
const search = createRoute({
  getParentRoute: () => root,
  path: '/search',
  validateSearch: (search: Record<string, unknown>): { q?: string } => ({
    q: typeof search.q === 'string' ? search.q.slice(0, 500) : undefined,
  }),
  component: lazyRouteComponent(() => import('../pages/Search'), 'SearchMemories'),
});
const LazyMemoryDetail = lazyRouteComponent(() => import('../pages/MemoryDetail'), 'MemoryDetail');
const detail = createRoute({
  getParentRoute: () => root,
  path: '/memories/$id',
  validateSearch: (search: Record<string, unknown>): { mode?: 'edit' | 'delete' } => ({
    mode: search.mode === 'edit' || search.mode === 'delete' ? search.mode : undefined,
  }),
  component: () => <LazyMemoryDetail id={detail.useParams().id} />,
});
const conflicts = createRoute({
  getParentRoute: () => root,
  path: '/conflicts',
  component: lazyRouteComponent(() => import('../pages/Conflicts'), 'Conflicts'),
});
const faith = createRoute({
  getParentRoute: () => root,
  path: '/faith',
  validateSearch: (
    search: Record<string, unknown>,
  ): { view?: string; date?: string; reading?: number } => ({
    view: typeof search.view === 'string' ? search.view : undefined,
    date: typeof search.date === 'string' ? search.date : undefined,
    reading:
      typeof search.reading === 'number' && Number.isInteger(search.reading) && search.reading >= 0
        ? search.reading
        : undefined,
  }),
  component: lazyRouteComponent(() => import('../pages/Faith'), 'Faith'),
});
const acervo = createRoute({
  getParentRoute: () => root,
  path: '/acervo',
  component: lazyRouteComponent(() => import('../pages/Acervo'), 'Acervo'),
});
const astro = createRoute({
  getParentRoute: () => root,
  path: '/astro',
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    date?: string;
    time?: string;
    profile?: string;
    view?: 'sky' | 'maps' | 'lunar' | 'compare' | 'oracle' | 'profile';
    chart?: string;
    oracleEpoch?: 'selected';
  } => ({
    oracleEpoch: search.oracleEpoch === 'selected' ? 'selected' : undefined,
    view:
      search.view === 'sky' ||
      search.view === 'maps' ||
      search.view === 'lunar' ||
      search.view === 'compare' ||
      search.view === 'oracle' ||
      search.view === 'profile'
        ? search.view
        : undefined,
    chart: typeof search.chart === 'string' ? search.chart.slice(0, 100) : undefined,
    profile: typeof search.profile === 'string' ? search.profile : undefined,
    date:
      typeof search.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(search.date)
        ? search.date
        : undefined,
    time:
      typeof search.time === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(search.time)
        ? search.time
        : undefined,
  }),
  component: lazyRouteComponent(() => import('../pages/Astro'), 'Astro'),
});
const herbarium = createRoute({
  getParentRoute: () => root,
  path: '/herbarium',
  validateSearch: (
    search: Record<string, unknown>,
  ): { q?: string; kind?: string; favorites?: boolean } => ({
    q: typeof search.q === 'string' ? search.q.slice(0, 500) : undefined,
    kind: typeof search.kind === 'string' ? search.kind : undefined,
    favorites: search.favorites === true ? true : undefined,
  }),
  component: lazyRouteComponent(() => import('../pages/Herbarium'), 'Herbarium'),
});
const mood = createRoute({
  getParentRoute: () => root,
  path: '/mood',
  validateSearch: (search: Record<string, unknown>): { month?: string; day?: string } => ({
    month:
      typeof search.month === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(search.month)
        ? search.month
        : undefined,
    day:
      typeof search.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(search.day)
        ? search.day
        : undefined,
  }),
  component: lazyRouteComponent(() => import('../pages/Mood'), 'Mood'),
});
const insights = createRoute({
  getParentRoute: () => root,
  path: '/insights',
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    tab?: 'music';
    provider?: 'spotify' | 'lastfm' | 'musicbrainz' | 'essentia';
    mq?: string;
    artist?: string;
    track?: string;
    from?: string;
    to?: string;
    bpm?: string;
    mood?: string;
    weather?: string;
    season?: string;
    moonSign?: string;
    dimension?: string;
    limit?: number;
  } => ({
    tab: search.tab === 'music' ? 'music' : undefined,
    provider:
      search.provider === 'spotify' ||
      search.provider === 'lastfm' ||
      search.provider === 'musicbrainz' ||
      search.provider === 'essentia'
        ? search.provider
        : undefined,
    mq: typeof search.mq === 'string' ? search.mq.slice(0, 500) : undefined,
    artist: typeof search.artist === 'string' ? search.artist.slice(0, 500) : undefined,
    track: typeof search.track === 'string' ? search.track.slice(0, 500) : undefined,
    from: typeof search.from === 'string' ? search.from.slice(0, 500) : undefined,
    to: typeof search.to === 'string' ? search.to.slice(0, 500) : undefined,
    bpm: typeof search.bpm === 'string' ? search.bpm.slice(0, 500) : undefined,
    mood: typeof search.mood === 'string' ? search.mood.slice(0, 500) : undefined,
    weather: typeof search.weather === 'string' ? search.weather.slice(0, 500) : undefined,
    season: typeof search.season === 'string' ? search.season.slice(0, 500) : undefined,
    moonSign: typeof search.moonSign === 'string' ? search.moonSign.slice(0, 500) : undefined,
    dimension: typeof search.dimension === 'string' ? search.dimension.slice(0, 500) : undefined,
    limit:
      typeof search.limit === 'number' &&
      Number.isInteger(search.limit) &&
      search.limit >= 30 &&
      search.limit <= 3000
        ? search.limit
        : undefined,
  }),
  component: lazyRouteComponent(() => import('../pages/Insights'), 'Insights'),
});
const settings = createRoute({
  getParentRoute: () => root,
  path: '/settings',
  validateSearch: (search: Record<string, unknown>): { section?: string } => ({
    section: typeof search.section === 'string' ? search.section : undefined,
  }),
  component: lazyRouteComponent(() => import('../pages/Settings'), 'SettingsPage'),
});
const integrations = createRoute({
  getParentRoute: () => root,
  path: '/integrations',
  component: lazyRouteComponent(() => import('../pages/Integrations'), 'IntegrationsPage'),
});
const inboxRoute = createRoute({
  getParentRoute: () => root,
  path: '/inbox',
  component: lazyRouteComponent(() => import('../pages/Inbox'), 'Inbox'),
});
const vault = createRoute({
  getParentRoute: () => root,
  path: '/vault',
  component: lazyRouteComponent(() => import('../pages/Vault'), 'Vault'),
});
export const router = createRouter({
  routeTree: root.addChildren([
    home,
    astro,
    herbarium,
    mood,
    timeline,
    diary,
    capsules,
    search,
    detail,
    conflicts,
    settings,
    insights,
    integrations,
    faith,
    acervo,
    inboxRoute,
    vault,
  ]),
  history: createHashHistory(),
  defaultPendingComponent: () => <SurfaceLoading label="Carregando página" />,
  defaultPreload: 'intent',
});
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
