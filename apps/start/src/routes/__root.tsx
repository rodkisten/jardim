import {
  createRootRouteWithContext,
  HeadContent,
  Outlet,
  Scripts,
} from "@tanstack/react-router"
import "@fontsource-variable/inter"
import "@fontsource-variable/fraunces"
import "../app.css"
import { OriginalShell } from "../original-shell"
export const Route = createRootRouteWithContext<{
  queryClient: import("@tanstack/react-query").QueryClient
}>()({
  validateSearch: (
    search: Record<string, unknown>,
  ): { overlay?: "command" | "modules"; commandQuery?: string } => ({
    overlay:
      search.overlay === "command" || search.overlay === "modules"
        ? search.overlay
        : undefined,
    commandQuery:
      typeof search.commandQuery === "string" ? search.commandQuery : undefined,
  }),
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "theme-color", content: "#17171b" },
      { name: "robots", content: "noindex,nofollow" },
      { title: "O jardim do Rod · RSC Lab" },
    ],
  }),
  shellComponent: ({ children }) => (
    <html lang="pt-BR">
      <head>
        <HeadContent />
      </head>
      <body className="min-h-dvh font-sans">
        {children}
        <Scripts />
      </body>
    </html>
  ),
  component: () => (
    <OriginalShell>
      <Outlet />
    </OriginalShell>
  ),
})
