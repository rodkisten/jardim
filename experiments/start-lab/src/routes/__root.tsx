import {
  createRootRoute,
  HeadContent,
  Outlet,
  Scripts,
} from "@tanstack/react-router"
import "@fontsource-variable/inter"
import "@fontsource-variable/fraunces"
import "../app.css"
export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "theme-color", content: "#17171b" },
      { name: "robots", content: "noindex,nofollow" },
      { title: "O jardim do Rod · RSC Lab" },
    ],
  }),
  component: () => (
    <html lang="pt-BR">
      <head>
        <HeadContent />
      </head>
      <body className="min-h-dvh font-sans">
        <Outlet />
        <Scripts />
      </body>
    </html>
  ),
})
