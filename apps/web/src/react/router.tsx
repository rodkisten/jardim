import { LayoutSortable, LayoutItem } from '../components/LayoutSortable';
import { LayoutEditToggle } from '../components/LayoutEditToggle';
import { useLayoutEditing } from '../hooks/useLayoutEditing';
import { useSurfaceLayout, reorderSurface } from '../hooks/useSurfaceLayout';
import { useLayoutEffect, useState, type CSSProperties } from 'react';
import { useScrollActions } from '../hooks/useScrollActions';
import { areaForPath } from '../utils/area-theme';
import { RouteMotion } from './RouteMotion';
import { useCloudAutoSync } from '../utils/cloud-sync-auto';
import { useModules, moduleForPath } from '../hooks/useModules';
import { SyncStatus } from '../components/SyncStatus';
import { journalRoutes } from './routes/journal';
import { cultureRoutes } from './routes/culture';
import { systemRoutes } from './routes/system';
import { JardimCommand } from '../components/JardimCommand';
import { SurfaceLoading } from '../components/SurfaceState';
import {
  createRootRouteWithContext,
  createRouter,
  Link,
  Outlet,
  useRouterState,
  useNavigate,
  useSearch,
  createBrowserHistory,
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
// Native snapshots are opt-in for page links, never for search-only navigation.
function pageTransition(current: string, target: string) {
  return (
    current !== target &&
    typeof document.startViewTransition === 'function' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
const items = [
  { to: '/', label: 'Hoje', icon: House },
  { to: '/timeline', label: 'Timeline', icon: CalendarDays },
  { to: '/diary', label: 'Diário', icon: BookOpen },
  { to: '/capsules', label: 'Cápsulas', icon: Layers },
  { to: '/faith', label: 'Fé', icon: Cross },
  { to: '/acervo', label: 'Acervo', icon: LibraryBig },
] as const;
function Shell() {
  useCloudAutoSync();
  const preferences = useModules();
  const editing = useLayoutEditing();
  const order = useSurfaceLayout('navigation');
  const [layoutError, setLayoutError] = useState('');
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const active = moduleForPath(pathname);
  const area = areaForPath(pathname);
  useLayoutEffect(() => {
    document.documentElement.dataset.area = area;
    return () => { delete document.documentElement.dataset.area; };
  }, [area]);
  const actionsHidden = useScrollActions(pathname);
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
  const activeIndex = visible.findIndex((item) =>
    item.to === '/' ? pathname === '/' : pathname === item.to || pathname.startsWith(item.to + '/'),
  );
  return (
    <div
      data-actions-hidden={actionsHidden && !editing && !exploring ? 'true' : undefined}
      className="jardim-shell mx-auto min-h-dvh max-w-3xl"
    >
      <header className="jardim-header flex items-center gap-1 px-4 pb-1">
        <Link to="/" aria-label="Jardim, início" className="flex items-center gap-1.5">
          <Flower2 className="size-5 text-primary" />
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
      <main className="jardim-main px-4 pt-1 sm:px-8">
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
          <RouteMotion pathname={pathname}>
            <Outlet />
          </RouteMotion>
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
          style={
            {
              gridTemplateColumns: `repeat(${Math.max(1, visible.length)}, minmax(0, 1fr))`,
              '--nav-count': Math.max(1, visible.length),
              '--nav-index': Math.max(0, activeIndex),
            } as CSSProperties
          }
          data-sliding={!editing && activeIndex >= 0 ? 'true' : undefined}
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
                viewTransition={pageTransition(pathname, to)}
                activeOptions={{ exact: to === '/', includeSearch: false }}
                activeProps={{ className: 'jardim-nav-active' }}
                inactiveProps={{ className: 'text-muted-foreground' }}
                className="jardim-nav-link flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-lg text-[10px]"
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
          <div className="jardim-motion-reveal absolute bottom-full right-0 mb-2 w-52 space-y-1 rounded-2xl border border-border bg-card p-2 shadow-xl">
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
const root = createRootRouteWithContext<RouterContext>()({
  component: Shell,
  validateSearch: (search: Record<string, unknown>): { overlay?: 'command' | 'modules' } => ({
    overlay:
      search.overlay === 'command' || search.overlay === 'modules' ? search.overlay : undefined,
  }),
});
import { legacyRoute } from '../utils/spa-navigation';
import { queryClient, type RouterContext } from './query-client';
const legacy = legacyRoute(window.location.pathname, window.location.hash);
if (legacy) window.history.replaceState(window.history.state, '', legacy);
export const router = createRouter({
  routeTree: root.addChildren([
    ...journalRoutes(root),
    ...cultureRoutes(root),
    ...systemRoutes(root),
  ]),
  history: createBrowserHistory(),
  scrollRestoration: true,
  context: { queryClient },
  defaultPreloadStaleTime: 0,
  defaultPendingComponent: () => <SurfaceLoading label="Carregando página" />,
  defaultPreload: 'intent',
  defaultErrorComponent: ({ reset }) => (
    <section role="alert" className="space-y-3 rounded-xl border border-border p-4">
      <h1 className="text-lg font-medium">Não foi possível abrir esta página</h1>
      <button type="button" className="text-primary underline" onClick={reset}>
        Tentar novamente
      </button>
      <Link to="/" className="block text-primary">
        Voltar ao Jardim
      </Link>
    </section>
  ),
  defaultNotFoundComponent: () => (
    <section className="space-y-3 p-4">
      <h1 className="text-lg font-medium">Página não encontrada</h1>
      <Link to="/" className="text-primary">
        Voltar ao Jardim
      </Link>
    </section>
  ),
});
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
