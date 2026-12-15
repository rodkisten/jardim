import { lazy, Suspense, useEffect, useState, useLayoutEffect } from "react"
import { Link, Outlet, useRouterState, useSearch } from "@tanstack/react-router"
import { Plus } from "lucide-react"

import { useLayoutEditing } from "../hooks/useLayoutEditing"
import { useModules, moduleForPath } from "../hooks/useModules"
import { areaForPath } from "../utils/area-theme"
import { useScrollActions } from "../hooks/useScrollActions"

import { RouteMotion } from "../react/RouteMotion"
import { LayoutEditToggle } from "../components/LayoutEditToggle"
import { SyncStatus } from "../components/SyncStatus"
import "./date-snap.css"
import { ReaderNavigation } from "./ReaderNavigation"
import { AppHeader } from "./AppHeader"
import { GardenBreadcrumbs } from "./GardenBreadcrumbs"
import { BottomNavigation } from "./BottomNavigation"
import { ModuleExplorer } from "./ModuleExplorer"

const BrowserEffects = lazy(() => import("./ShellBrowserEffects"))
function BrowserRuntime({pathname}:{pathname:string}) {
  const [mounted,setMounted]=useState(false)
  useEffect(()=>setMounted(true),[])
  return mounted ? <Suspense fallback={null}><BrowserEffects pathname={pathname}/></Suspense> : null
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

/* ============================================================================
 * TODO(EXTRACT): Mover este botão para `src/components/FloatingCreateAction.tsx`
 * (ou unificar junto ao `ModuleExplorer` em `src/components/FloatingActions.tsx`)
 * Motivo: Regra de visibilidade acoplada a rota/preferências + estilização fixa
 * concorrendo com o `ModuleExplorer` na mesma camada de z-index.
 * ============================================================================ */
interface FloatingCreateActionProps {
  visible: boolean
  collapsed: boolean
}

function FloatingCreateAction({ visible, collapsed }: FloatingCreateActionProps) {
  if (!visible) return null

  return (
    <Link
      to="/diary"
      aria-label="Criar memória"
      aria-hidden={collapsed}
      tabIndex={collapsed ? -1 : undefined}
      className={"fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-[max(0.75rem,calc((100%-48rem)/2+0.75rem))] z-50 grid size-[60px] place-items-center rounded-full border border-white/25 bg-[color-mix(in_srgb,var(--primary)_65%,transparent)] text-primary-foreground shadow-[inset_0_1px_2px_rgba(255,255,255,.45),0_8px_24px_rgba(0,0,0,.22)] backdrop-blur-[24px] backdrop-saturate-[1.8] transition-[opacity,translate,scale] duration-[560ms] ease-[cubic-bezier(.22,1.12,.36,1)] active:scale-[.82] active:duration-100 motion-reduce:transition-none "+(collapsed?"pointer-events-none translate-y-3 scale-75 opacity-0":"translate-y-0 scale-100 opacity-100")}
    >
      <Plus className="size-5" />
    </Link>
  )
}

export function Shell({ children, enableBrowserServices = true }: { children?: import("react").ReactNode; enableBrowserServices?: boolean } = {}) {

  const preferences = useModules()
  const editing = useLayoutEditing()

  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })
  const exploring = useSearch({
    from: "__root__",
    select: (search) => search.overlay === "modules",
  })

  useLayoutEffect(()=>{const root=document.documentElement;root.dataset.area=areaForPath(pathname);if(pathname==="/timeline"||pathname==="/activity")root.dataset.dateSnap="true";return ()=>{delete root.dataset.area;delete root.dataset.dateSnap}},[pathname])
  const actionsHidden = useScrollActions(pathname)

  const activeModule = moduleForPath(pathname)
  const isModuleDisabled = Boolean(
    activeModule && !preferences.modules[activeModule.id],
  )
  const shouldHideActions = actionsHidden && !editing && !exploring
  const immersiveBible = useRouterState({
    select: (state) => state.location.pathname.startsWith("/fe/biblia"),
  })
  const readingBook = useRouterState({
    select: (state) => {
      const search = new URLSearchParams(state.location.searchStr)
      return (
        state.location.pathname === "/faith" &&
        search.get("view") === "library" &&
        Boolean(search.get("work"))
      )
    },
  })
  const readingNote = pathname.startsWith("/memories/")
  const noteEditing = useRouterState({
    select: (state) =>
      state.location.pathname.startsWith("/memories/") &&
      new URLSearchParams(state.location.searchStr).get("mode") === "edit",
  })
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
        <GardenBreadcrumbs pathname={pathname} />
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
            <SyncStatus />
          </footer>
        )}
      </main>

      {!immersiveBible && !readingBook && !noteEditing && (
        <BottomNavigation pathname={pathname} editing={editing} collapsed={shouldHideActions} />
      )}
      <FloatingCreateAction
        visible={!immersiveBible && !readingBook && canShowCreateAction}
        collapsed={shouldHideActions}
      />
      {pathname === "/" && <ModuleExplorer exploring={exploring} />}
    </div>
  )
}
