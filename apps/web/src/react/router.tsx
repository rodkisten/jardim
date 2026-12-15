import { Shell } from "../app/Shell";
import { journalRoutes } from "./routes/journal";
import { cultureRoutes } from "./routes/culture";
import { systemRoutes } from "./routes/system";
import { SurfaceLoading } from "../components/SurfaceState";
import {
  createRootRouteWithContext,
  createRouter,
  Link,
  createBrowserHistory,
} from "@tanstack/react-router";
const root = createRootRouteWithContext<RouterContext>()({
  component: Shell,
  validateSearch: (
    search: Record<string, unknown>,
  ): { overlay?: "command" | "modules"; commandQuery?: string } => ({
    commandQuery: typeof search.commandQuery === "string" ? search.commandQuery : undefined,
    overlay:
      search.overlay === "command" || search.overlay === "modules"
        ? search.overlay
        : undefined,
  }),
});
import { legacyRoute } from "../utils/spa-navigation";
import { queryClient, type RouterContext } from "./query-client";
export function normalizeBrowserLocation() {
  if (typeof window === "undefined") return;
  const legacy = legacyRoute(window.location.pathname, window.location.hash);
  if (legacy) window.history.replaceState(window.history.state, "", legacy);
}
normalizeBrowserLocation();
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
  defaultPreload: "intent",
  defaultErrorComponent: ({ reset }) => (
    <section
      role="alert"
      className="space-y-3 rounded-xl border border-border p-4"
    >
      <h1 className="text-lg font-medium">
        Não foi possível abrir esta página
      </h1>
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
declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
