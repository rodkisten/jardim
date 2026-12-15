import {
  createRoute,
  lazyRouteComponent,
  type AnyRootRoute,
} from "@tanstack/react-router";
export function systemRoutes<T extends AnyRootRoute>(parent: T, options: { clientOnly?: boolean } = {}) {
  const settings = createRoute({
    getParentRoute: () => parent,
    ...(options.clientOnly ? { ssr: false as const } : {}),
    path: "/settings",
    validateSearch: (
      search: Record<string, unknown>,
    ): { section?: string } => ({
      section: typeof search.section === "string" ? search.section : undefined,
    }),
    component: lazyRouteComponent(
      () => import("../../features/settings/pages/Settings"),
      "SettingsPage",
    ),
  });
  const integrations = createRoute({
    getParentRoute: () => parent,
    ...(options.clientOnly ? { ssr: false as const } : {}),
    path: "/integrations",
    component: lazyRouteComponent(
      () => import("../../features/integrations/pages/Integrations"),
      "IntegrationsPage",
    ),
  });
  const inboxRoute = createRoute({
    getParentRoute: () => parent,
    ...(options.clientOnly ? { ssr: false as const } : {}),
    path: "/inbox",
    component: lazyRouteComponent(
      () => import("../../features/inbox/pages/Inbox"),
      "Inbox",
    ),
  });
  const activity = createRoute({
    getParentRoute: () => parent,
    ...(options.clientOnly ? { ssr: false as const } : {}),
    path: "/activity",
    validateSearch: (
      search: Record<string, unknown>,
    ): {
      q?: string;
      source?: "google_my_activity" | "youtube_history" | "imdb" | "netflix";
      product?: string;
    } => ({
      q: typeof search.q === "string" ? search.q.slice(0, 100) : undefined,
      source:
        search.source === "google_my_activity" ||
        search.source === "youtube_history" ||
        search.source === "imdb" ||
        search.source === "netflix"
          ? search.source
          : undefined,
      product:
        typeof search.product === "string"
          ? search.product.slice(0, 80)
          : undefined,
    }),
    component: lazyRouteComponent(
      () => import("../../features/activity/pages/Activity"),
      "ActivityPage",
    ),
  });
  const vault = createRoute({
    getParentRoute: () => parent,
    ...(options.clientOnly ? { ssr: false as const } : {}),
    path: "/vault",
    component: lazyRouteComponent(
      () => import("../../features/vault/pages/Vault"),
      "Vault",
    ),
  });

  const lab = createRoute({
    getParentRoute: () => parent,
    ...(options.clientOnly ? { ssr: false as const } : {}),
    path: "/lab",
    validateSearch: (
      search: Record<string, unknown>,
    ): { mode?: "all"; q?: string; widget?: string } => ({
      mode: search.mode === "all" ? "all" : undefined,
      q: typeof search.q === "string" ? search.q.slice(0, 100) : undefined,
      widget:
        typeof search.widget === "string"
          ? search.widget.slice(0, 80)
          : undefined,
    }),
    component: lazyRouteComponent(
      () => import("../../features/garden-lab/GardenLab"),
      "GardenLab",
    ),
  });
  return [settings, integrations, inboxRoute, activity, vault, lab] as const;
}
