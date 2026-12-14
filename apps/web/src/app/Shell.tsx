import { useEffect, useLayoutEffect } from "react";
import { startImageOcr } from "../utils/image-ocr-runtime";
import {
  Link,
  Outlet,
  useRouterState,
  useSearch,
} from "@tanstack/react-router";
import { Plus } from "lucide-react";

import { useCloudAutoSync } from "../utils/cloud-sync-auto";
import { areaForPath } from "../utils/area-theme";
import { useLayoutEditing } from "../hooks/useLayoutEditing";
import { useModules, moduleForPath } from "../hooks/useModules";
import { useScrollActions } from "../hooks/useScrollActions";

import { RouteMotion } from "../react/RouteMotion";
import { LayoutEditToggle } from "../components/LayoutEditToggle";
import { SyncStatus } from "../components/SyncStatus";
import "./date-snap.css";
import { ReaderNavigation } from "./ReaderNavigation";
import { AppHeader } from "./AppHeader";
import { GardenBreadcrumbs } from "./GardenBreadcrumbs";
import { BottomNavigation } from "./BottomNavigation";
import { ModuleExplorer } from "./ModuleExplorer";

/* ============================================================================
 * TODO(EXTRACT): Mover este hook para `src/hooks/useDocumentArea.ts`
 * Motivo: Manipulação imperativa de atributos globais no `document.documentElement`
 * não deve poluir o componente estrutural do Shell.
 * ============================================================================ */
function useDocumentArea(pathname: string) {
  const area = areaForPath(pathname);

  useLayoutEffect(() => {
    document.documentElement.dataset.area = area;
    return () => {
      delete document.documentElement.dataset.area;
    };
  }, [area]);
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
  );
}

/* ============================================================================
 * TODO(EXTRACT): Mover este botão para `src/components/FloatingCreateAction.tsx`
 * (ou unificar junto ao `ModuleExplorer` em `src/components/FloatingActions.tsx`)
 * Motivo: Regra de visibilidade acoplada a rota/preferências + estilização fixa
 * concorrendo com o `ModuleExplorer` na mesma camada de z-index.
 * ============================================================================ */
interface FloatingCreateActionProps {
  visible: boolean;
}

function FloatingCreateAction({ visible }: FloatingCreateActionProps) {
  if (!visible) return null;

  return (
    <Link
      to="/diary"
      aria-label="Criar memória"
      className="jardim-create fixed grid size-11 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg"
    >
      <Plus className="size-5" />
    </Link>
  );
}

export function Shell() {
  useCloudAutoSync();
  useEffect(() => startImageOcr(), []);

  const preferences = useModules();
  const editing = useLayoutEditing();

  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const exploring = useSearch({
    from: "__root__",
    select: (search) => search.overlay === "modules",
  });

  useDocumentArea(pathname);
  useLayoutEffect(() => {
    if (pathname !== "/timeline" && pathname !== "/activity") return;
    const root = document.documentElement;
    root.dataset.dateSnap = "true";
    return () => {
      delete root.dataset.dateSnap;
    };
  }, [pathname]);
  const actionsHidden = useScrollActions(pathname);

  const activeModule = moduleForPath(pathname);
  const isModuleDisabled = Boolean(
    activeModule && !preferences.modules[activeModule.id],
  );
  const shouldHideActions = actionsHidden && !editing && !exploring;
  const immersiveBible = useRouterState({
    select: (state) => state.location.pathname.startsWith("/fe/biblia"),
  });
  const readingBook = useRouterState({
    select: (state) => {
      const search = new URLSearchParams(state.location.searchStr);
      return (
        state.location.pathname === "/faith" &&
        search.get("view") === "library" &&
        Boolean(search.get("work"))
      );
    },
  });
  const readingNote = pathname.startsWith("/memories/");
  const noteEditing = useRouterState({
    select: (state) =>
      state.location.pathname.startsWith("/memories/") &&
      new URLSearchParams(state.location.searchStr).get("mode") === "edit",
  });
  const canShowCreateAction =
    !readingNote &&
    !editing &&
    pathname !== "/diary" &&
    preferences.modules.diary;

  return (
    <div
      data-actions-hidden={shouldHideActions ? "true" : undefined}
      className="jardim-shell mx-auto min-h-dvh max-w-3xl"
    >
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
            <Outlet />
          </RouteMotion>
        )}
        {!immersiveBible && !readingBook && !noteEditing && (
          <footer className="mt-5 border-t border-border/50 pt-2">
            <SyncStatus />
          </footer>
        )}
      </main>

      {(pathname === "/" || pathname === "/studio" || pathname.startsWith("/studio/")) && (
        <BottomNavigation pathname={pathname} editing={editing} />
      )}
      <FloatingCreateAction
        visible={!immersiveBible && !readingBook && canShowCreateAction}
      />
      {pathname === "/" && <ModuleExplorer exploring={exploring} />}
    </div>
  );
}
