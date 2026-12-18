import { createRouter } from "@tanstack/react-router"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { createElement } from "react"
import { createWorkspaceRouteTree } from "./shared-route-tree"
export function getRouter() {
  const queryClient = new QueryClient()
  return createRouter({
    context: { queryClient },
    routeTree: createWorkspaceRouteTree(),
    scrollRestoration: true,
    defaultPreload: "intent",
    Wrap: ({ children }) =>
      createElement(QueryClientProvider, { client: queryClient }, children),
  })
}
declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
