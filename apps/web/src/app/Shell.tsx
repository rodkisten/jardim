
import {
  lazy,
  useLayoutEffect,
  type ReactNode,
} from "react";

import {
  Link,
  Outlet,
  useRouterState,
  useSearch,
} from "@tanstack/react-router";

import { LayoutEditToggle } from "../components/LayoutEditToggle";
import { useLayoutEditing } from "../hooks/useLayoutEditing";
import { moduleForPath, useModules } from "../hooks/useModules";
import { useScrollActions } from "../hooks/useScrollActions";
import { RouteMotion } from "../react/RouteMotion";
import { areaForPath } from "../utils/area-theme";

import { AppHeader } from "./AppHeader";
import { BottomNavigation } from "./BottomNavigation";
import { BrowserIsland } from "./BrowserIsland";
import { ComposeFab } from "./ComposeFab";
import { GardenBreadcrumbs } from "./GardenBreadcrumbs";
import { ReaderNavigation } from "./ReaderNavigation";

import "./date-snap.css";

const BrowserEffects = lazy(
  () => import("./ShellBrowserEffects"),
);

const SyncStatus = lazy(() =>
  import("../components/SyncStatus").then((module) => ({
    default: module.SyncStatus,
  })),
);

const ModuleExplorer = lazy(() =>
  import("./ModuleExplorer").then((module) => ({
    default: module.ModuleExplorer,
  })),
);

interface ShellProps {
  children?: ReactNode;
  enableBrowserServices?: boolean;
}

interface ShellPresentation {
  readingNote: boolean;
  noteEditing: boolean;
  immersive: boolean;
  showNavigation: boolean;
  mainPadding: string;
}

function resolveShellPresentation(
  pathname: string,
  searchStr: string,
): ShellPresentation {
  const search = new URLSearchParams(searchStr);

  const immersiveBible = pathname.startsWith("/fe/biblia");

  const readingBook =
    pathname === "/faith" &&
    search.get("view") === "library" &&
    Boolean(search.get("work"));

  const readingNote = pathname.startsWith("/memories/");

  const noteEditing =
    readingNote && search.get("mode") === "edit";

  const immersive = immersiveBible || readingBook;

  const showNavigation = !immersive && !noteEditing;

  const mainPadding = immersive
    ? "pb-6"
    : noteEditing
      ? ""
      : "pb-[calc(7rem+env(safe-area-inset-bottom))]";

  return {
    readingNote,
    noteEditing,
    immersive,
    showNavigation,
    mainPadding,
  };
}

function useShellDocumentTheme(pathname: string) {
  useLayoutEffect(() => {
    const root = document.documentElement;

    root.dataset.area = areaForPath(pathname);

    const dateSnapEnabled =
      pathname === "/timeline" ||
      pathname === "/activity";

    if (dateSnapEnabled) {
      root.dataset.dateSnap = "true";
    } else {
      delete root.dataset.dateSnap;
    }
  }, [pathname]);
}

function DisabledModuleNotice() {
  return (
    <section className="space-y-3 rounded-2xl border border-border p-5">
      <h1 className="jardim-editorial text-2xl">
        Módulo desativado
      </h1>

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

export function Shell({
  children,
  enableBrowserServices = true,
}: ShellProps = {}) {
  const preferences = useModules();
  const editing = useLayoutEditing();

  // Preserve the visible shell until navigation commits.
  const location = useRouterState({
    select: (state) =>
      state.resolvedLocation ?? state.location,
  });

  const pathname = location.pathname;

  const exploring = useSearch({
    from: "__root__",
    select: (search) => search.overlay === "modules",
  });

  useShellDocumentTheme(pathname);

  const actionsHidden = useScrollActions(pathname);

  const presentation = resolveShellPresentation(
    pathname,
    location.searchStr,
  );

  const activeModule = moduleForPath(pathname);

  const isModuleDisabled = Boolean(
    activeModule &&
      !preferences.modules[activeModule.id],
  );

  const shouldHideActions =
    actionsHidden && !editing && !exploring;

  const canShowCreateAction =
    !presentation.immersive &&
    !presentation.readingNote &&
    !editing &&
    pathname !== "/diary" &&
    !pathname.startsWith("/life/") &&
    pathname !== "/life" &&
    preferences.modules.diary;

  return (
    <div
      data-actions-hidden={
        shouldHideActions ? "true" : undefined
      }
      className="jardim-shell mx-auto min-h-dvh max-w-3xl"
    >
      {enableBrowserServices && (
        <BrowserIsland>
          <BrowserEffects pathname={pathname} />
        </BrowserIsland>
      )}

      {presentation.showNavigation && (
        <>
          <AppHeader
            insights={preferences.modules.insights}
            pathname={pathname}
          />

          <GardenBreadcrumbs pathname={pathname} />
        </>
      )}

      {presentation.noteEditing && (
        <div className="px-4 pt-1">
          <ReaderNavigation pathname={pathname} />
        </div>
      )}

      <main
        className={[
          "jardim-main px-4 pt-1 sm:px-8",
          presentation.mainPadding,
        ].join(" ")}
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

        {presentation.showNavigation && (
          <footer className="mt-5 border-t border-border/50 pt-2">
            <BrowserIsland>
              <SyncStatus compact={pathname === "/life"} />
            </BrowserIsland>
          </footer>
        )}
      </main>

      {presentation.showNavigation && (
        <BottomNavigation
          pathname={pathname}
          editing={editing}
          collapsed={shouldHideActions}
        />
      )}

      <ComposeFab
        visible={canShowCreateAction}
        collapsed={shouldHideActions}
      />

      {pathname === "/" && (
        <BrowserIsland>
          <ModuleExplorer exploring={exploring} />
        </BrowserIsland>
      )}
    </div>
  );
}
