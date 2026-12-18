import { ClientBootstrap } from "../client-bootstrap";
import {
  createRootRouteWithContext,
  HeadContent,
  Outlet,
  Scripts,
  useRouterState,
} from "@tanstack/react-router";
import "@fontsource-variable/inter";
import "@fontsource-variable/fraunces";
import "../app.css";
import { areaForPath } from "../utils/area-theme";
import { OriginalShell } from "../original-shell";
export const Route = createRootRouteWithContext<{
  queryClient: import("@tanstack/react-query").QueryClient;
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
    links: [
      {
        rel: "manifest",
        href: "/manifest.webmanifest",
      },
      {
        rel: "icon",
        href: "/icon.svg",
        type: "image/svg+xml",
      },
      {
        rel: "apple-touch-icon",
        href: "/icon-180.png",
      },
    ],
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "theme-color", content: "#17171b" },
      { name: "robots", content: "noindex,nofollow" },
      { title: "O jardim do Rod · RSC Lab" },
    ],
  }),
  shellComponent: GardenDocument,
  component: () => (
    <ClientBootstrap>
      <OriginalShell>
        <Outlet />
      </OriginalShell>
    </ClientBootstrap>
  ),
});

function GardenDocument({ children }: { children: import("react").ReactNode }) {
  const pathname = useRouterState({
    select: (state) => (state.resolvedLocation ?? state.location).pathname,
  });
  return (
    <html lang="pt-BR" data-area={areaForPath(pathname)}>
      <head>
        <HeadContent />
      </head>
      <body className="min-h-dvh font-sans">
        {children}
        <Scripts />
      </body>
    </html>
  );
}
