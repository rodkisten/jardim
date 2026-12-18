import { lazy, Suspense, useEffect, useState, useLayoutEffect } from "react"
import { Link, Outlet, useRouterState, useSearch } from "@tanstack/react-router"
import { ComposeFab } from "./ComposeFab"

import { useLayoutEditing } from "../hooks/useLayoutEditing"
import { useModules, moduleForPath } from "../hooks/useModules"
import { areaForPath } from "../utils/area-theme"
import { useScrollActions } from "../hooks/useScrollActions"

import { RouteMotion } from "../react/RouteMotion"
import { LayoutEditToggle } from "../components/LayoutEditToggle"
import { BrowserIsland } from "./BrowserIsland"
const SyncStatus = lazy(() => import("../components/SyncStatus").then(m => ({ default: m.SyncStatus })))
import "./date-snap.css"
import { ReaderNavigation } from "./ReaderNavigation"
import { AppHeader } from "./AppHeader"
const GardenBreadcrumbs = lazy(() => import("./GardenBreadcrumbs").then(m => ({ default: m.GardenBreadcrumbs })))
import { BottomNavigation } from "./BottomNavigation"
const ModuleExplorer = lazy(() => import("./ModuleExplorer").then(m => ({ default: m.ModuleExplorer })))

const BrowserEffects = lazy(() => import("./ShellBrowserEffects"))
function BrowserRuntime({ pathname }: { pathname: string }) {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  return mounted ? (
    <Suspense fallback={null}>
      <BrowserEffects pathname={pathname} />
    </Suspense>
  ) : null
}

/* ============================================================================
 * TODO(EXTRACT): Mover este componente para `src/components/DisabledModuleNotice.tsx`
 * Motivo: Estado de fallback de rota/permissão com UI própria. Extrair limpa
 * o miolo do `<main>` e permite reutilizar em guards de rota futuramente.
 * ============================================================================ */
function DisabledModuleNotice() {
  return (
    <section className="space-y-3 rounded-2xl border border-border p-5">
      <h1 className="jardim-editorial text-2xl">Módulo desativado</h1>
      <p className="text-sm text-muted-foreground">
        Seus dados continuam guardados.
      </p>
      <Link
        to="/settings"
        className="inline-block text-sm font-medium text-primary hover:underline"
      >
        Abrir configurações
      </Link>
    </section>
  )
}

export function Shell({
  children,
  enableBrowserServices = true,
}: {
  children?: import("react").ReactNode
  enableBrowserServices?: boolean
} = {}) {
  const preferences = useModules()
  const editing = useLayoutEditing()

  // Keep the visible shell on the resolved location until navigation commits.
  const location = useRouterState({
    select: (state) => state.resolvedLocation ?? state.location,
  })
  const pathname = location.pathname
  const exploring = useSearch({
    from: "__root__",
    select: (search) => search.overlay === "modules",
  })

  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.area = areaForPath(pathname)
    if (pathname === "/timeline" || pathname === "/activity")
      root.dataset.dateSnap = "true"
    else delete root.dataset.dateSnap
  }, [pathname])
  const actionsHidden = useScrollActions(pathname)

  const activeModule = moduleForPath(pathname)
  const isModuleDisabled = Boolean(
    activeModule && !preferences.modules[activeModule.id],
  )
  const shouldHideActions = actionsHidden && !editing && !exploring
  const search = new URLSearchParams(location.searchStr)
  const immersiveBible = pathname.startsWith("/fe/biblia")
  const readingBook =
    pathname === "/faith" &&
    search.get("view") === "library" &&
    Boolean(search.get("work"))
  const readingNote = pathname.startsWith("/memories/")
  const noteEditing = readingNote && search.get("mode") === "edit"
  const canShowCreateAction =
    !readingNote &&
    !editing &&
    pathname !== "/diary" &&
    preferences.modules.diary

  return (
    <div
      data-actions-hidden={shouldHideActions ? "true" : undefined}
      className="jardim-shell mx-auto min-h-dvh max-w-3xl"
    >
      {enableBrowserServices && <BrowserRuntime pathname={pathname} />}
      {!immersiveBible && !readingBook && !noteEditing && (
        <AppHeader
          insights={preferences.modules.insights}
          pathname={pathname}
        />
      )}

      {!immersiveBible && !readingBook && !noteEditing && (
        <BrowserIsland><GardenBreadcrumbs pathname={pathname} /></BrowserIsland>
      )}

      {noteEditing && (
        <div className="px-4 pt-1">
          <ReaderNavigation pathname={pathname} />
        </div>
      )}
      <main
        className={
          "jardim-main px-4 pt-1 sm:px-8" +
          (immersiveBible || readingBook
            ? " pb-6"
            : noteEditing
              ? ""
              : " pb-[calc(7rem+env(safe-area-inset-bottom))]")
        }
      >
        {editing && (
          <div className="mb-3 flex justify-end">
            <LayoutEditToggle />
          </div>
        )}

        {isModuleDisabled ? (
          <DisabledModuleNotice />
        ) : (
          <RouteMotion pathname={pathname}>
            {children ?? <Outlet />}
          </RouteMotion>
        )}
        {!immersiveBible && !readingBook && !noteEditing && (
          <footer className="mt-5 border-t border-border/50 pt-2">
            <BrowserIsland><SyncStatus /></BrowserIsland>
          </footer>
        )}
      </main>

      {!immersiveBible && !readingBook && !noteEditing && (
        <BottomNavigation
          pathname={pathname}
          editing={editing}
          collapsed={shouldHideActions}
        />
      )}
      <ComposeFab
        visible={!immersiveBible && !readingBook && canShowCreateAction}
        collapsed={shouldHideActions}
      />
      {pathname === "/" && <BrowserIsland><ModuleExplorer exploring={exploring} /></BrowserIsland>}
    </div>
  )
}
