import {
  createRoute,
  lazyRouteComponent,
  useParams,
  type AnyRootRoute,
} from '@tanstack/react-router';
import { validTimelineDay } from '../../utils/timeline';
import { Home } from '../../pages/Home';
export function journalRoutes<T extends AnyRootRoute>(parent: T) {
  const home = createRoute({ getParentRoute: () => parent, path: '/', component: Home });
  const timeline = createRoute({
    getParentRoute: () => parent,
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
      date?: string;
    } => ({
      date: validTimelineDay(search.date),
      period: typeof search.period === 'string' ? search.period : undefined,
      source: typeof search.source === 'string' ? search.source : undefined,
      q: typeof search.q === 'string' ? search.q.slice(0, 500) : undefined,
      media: search.media === 'attachments' || search.media === 'links' ? search.media : undefined,
      sort: search.sort === 'oldest' ? 'oldest' : undefined,
      density:
        search.density === 'compact' || search.density === 'album' ? search.density : undefined,
    }),
    component: lazyRouteComponent(() => import('../../pages/Timeline'), 'Timeline'),
  });
  const diary = createRoute({
    getParentRoute: () => parent,
    path: '/diary',
    component: lazyRouteComponent(() => import('../../pages/Diary'), 'Diary'),
  });
  const capsules = createRoute({
    getParentRoute: () => parent,
    path: '/capsules',
    validateSearch: (search: Record<string, unknown>): { month?: string; capsule?: string } => ({
      month:
        typeof search.month === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(search.month)
          ? search.month
          : undefined,
      capsule: typeof search.capsule === 'string' ? search.capsule : undefined,
    }),
    component: lazyRouteComponent(() => import('../../pages/Capsules'), 'Capsules'),
  });
  const search = createRoute({
    getParentRoute: () => parent,
    path: '/search',
    validateSearch: (search: Record<string, unknown>): { q?: string } => ({
      q: typeof search.q === 'string' ? search.q.slice(0, 500) : undefined,
    }),
    component: lazyRouteComponent(() => import('../../pages/Search'), 'SearchMemories'),
  });
  const LazyMemoryDetail = lazyRouteComponent(
    () => import('../../pages/MemoryDetail'),
    'MemoryDetail',
  );
  const detail = createRoute({
    getParentRoute: () => parent,
    path: '/memories/$id',
    validateSearch: (search: Record<string, unknown>): { mode?: 'edit' | 'delete' } => ({
      mode: search.mode === 'edit' || search.mode === 'delete' ? search.mode : undefined,
    }),
    component: () => <LazyMemoryDetail id={useParams({ from: '/memories/$id' }).id} />,
  });
  const conflicts = createRoute({
    getParentRoute: () => parent,
    path: '/conflicts',
    component: lazyRouteComponent(() => import('../../pages/Conflicts'), 'Conflicts'),
  });

  return [home, timeline, diary, capsules, search, detail, conflicts] as const;
}
