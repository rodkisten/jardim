import { createRoute, lazyRouteComponent, type AnyRootRoute } from '@tanstack/react-router';
export function systemRoutes<T extends AnyRootRoute>(parent: T) {
  const settings = createRoute({
    getParentRoute: () => parent,
    path: '/settings',
    validateSearch: (search: Record<string, unknown>): { section?: string } => ({
      section: typeof search.section === 'string' ? search.section : undefined,
    }),
    component: lazyRouteComponent(() => import('../../pages/Settings'), 'SettingsPage'),
  });
  const integrations = createRoute({
    getParentRoute: () => parent,
    path: '/integrations',
    component: lazyRouteComponent(() => import('../../pages/Integrations'), 'IntegrationsPage'),
  });
  const inboxRoute = createRoute({
    getParentRoute: () => parent,
    path: '/inbox',
    component: lazyRouteComponent(() => import('../../pages/Inbox'), 'Inbox'),
  });
  const vault = createRoute({
    getParentRoute: () => parent,
    path: '/vault',
    component: lazyRouteComponent(() => import('../../pages/Vault'), 'Vault'),
  });

  return [settings, integrations, inboxRoute, vault] as const;
}
