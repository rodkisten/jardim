import { Link, useRouterState } from "@tanstack/react-router"
import type { ReactNode } from "react"
import { sections } from "./navigation"
import { LiquidNavigation } from "./liquid-navigation"
import { CommandPalette } from "./command-palette"
export function LabShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const current = sections.find((s) => s.to === pathname)
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border/70 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-5 py-3">
          <Link
            to="/"
            className="flex items-center gap-2 font-serif text-lg font-semibold"
          >
            <span aria-hidden="true">✳</span> O jardim do Rod
          </Link>
          <CommandPalette />
        </div>
      </header>
      <div className="mx-auto grid max-w-7xl lg:grid-cols-[14rem_minmax(0,1fr)]">
        <aside className="hidden border-r border-border/60 p-4 lg:block">
          <nav
            aria-label="Navegação principal"
            className="sticky top-20 space-y-1"
          >
            {sections.map((s) => (
              <Link
                key={s.to}
                to={s.to}
                activeOptions={{ exact: true }}
                activeProps={{ className: "bg-muted text-foreground" }}
                className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-muted-foreground hover:bg-muted/50"
              >
                <span aria-hidden="true">{s.icon}</span>
                {s.label}
              </Link>
            ))}
          </nav>
        </aside>
        <main className="min-w-0 space-y-6 px-5 pt-6 pb-28 sm:px-8 lg:pb-10">
          <nav
            aria-label="Breadcrumb"
            className="flex gap-2 text-xs text-muted-foreground"
          >
            <Link to="/">Jardim</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{current?.label ?? "Laboratório"}</span>
          </nav>
          {children}
          <footer className="border-t border-border pt-4 text-xs text-muted-foreground">
            RSC Lab · Dados sintéticos · Sem acesso à produção
          </footer>
        </main>
      </div>
      <LiquidNavigation />
    </div>
  )
}
