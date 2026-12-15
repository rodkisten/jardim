import {createGardenRouteTree} from "./route-tree";
import { SurfaceLoading } from "../components/SurfaceState";
import {
  createRouter,
  Link,
  createBrowserHistory,
} from "@tanstack/react-router";
import { legacyRoute } from "../utils/spa-navigation";
import { queryClient } from "./query-client";
export function normalizeBrowserLocation() {
  if (typeof window === "undefined") return;
  const legacy = legacyRoute(window.location.pathname, window.location.hash);
  if (legacy) window.history.replaceState(window.history.state, "", legacy);
}
normalizeBrowserLocation();
export const router = createRouter({
  routeTree: createGardenRouteTree(),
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
