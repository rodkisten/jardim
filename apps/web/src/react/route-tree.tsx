import { Shell } from "../app/Shell"
import { journalRoutes } from "./routes/journal"
import { cultureRoutes } from "./routes/culture"
import { systemRoutes } from "./routes/system"
import { createRootRouteWithContext } from "@tanstack/react-router"
import type { RouterContext } from "./query-client"
export function createGardenRouteTree() {
  const root = createRootRouteWithContext<RouterContext>()({
    component: Shell,
    validateSearch: (
      search: Record<string, unknown>,
    ): { overlay?: "command" | "modules"; commandQuery?: string } => ({
      commandQuery:
        typeof search.commandQuery === "string"
          ? search.commandQuery
          : undefined,
      overlay:
        search.overlay === "command" || search.overlay === "modules"
          ? search.overlay
          : undefined,
    }),
  })

  return root.addChildren(createGardenRoutes(root))
}

export function createGardenRoutes<
  T extends import("@tanstack/react-router").AnyRootRoute,
>(
  parent: T,
  options: {
    clientOnly?: boolean
    timelineComponent?: import("@tanstack/react-router").RouteComponent
    homeComponent?: import("@tanstack/react-router").RouteComponent
    faithComponent?: import("@tanstack/react-router").RouteComponent
    acervoComponent?: import("@tanstack/react-router").RouteComponent
  } = {},
) {
  return [
    ...journalRoutes(parent, options),
    ...cultureRoutes(parent, options),
    ...systemRoutes(parent, options),
  ] as const
}
