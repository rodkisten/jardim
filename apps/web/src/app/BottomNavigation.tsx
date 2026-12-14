import type { CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import {
  AudioLines,
  BookOpen,
  CalendarDays,
  Cross,
  House,
  Layers,
  LibraryBig,
} from "lucide-react";
import { toast } from "sonner";

import { LayoutItem, LayoutSortable } from "../components/LayoutSortable";
import { moduleForPath, useModules } from "../hooks/useModules";
import { reorderSurface, useSurfaceLayout } from "../hooks/useSurfaceLayout";

interface BottomNavigationProps {
  pathname: string;
  editing: boolean;
  rail?: boolean;
  onNavigate?: () => void;
}

interface NavStyleVars extends CSSProperties {
  "--nav-count": number;
  "--nav-index": number;
}

const NAV_ITEMS = [
  { to: "/", label: "Hoje", icon: House },
  { to: "/timeline", label: "Timeline", icon: CalendarDays },
  { to: "/diary", label: "Diário", icon: BookOpen },
  { to: "/capsules", label: "Cápsulas", icon: Layers },
  { to: "/faith", label: "Fé", icon: Cross },
  { to: "/acervo", label: "Acervo", icon: LibraryBig },
  { to: "/studio", label: "Studio", icon: AudioLines },
] as const;

const NAV_ITEMS_BY_PATH = new Map(NAV_ITEMS.map((item) => [item.to, item]));

// Native snapshots are opt-in for page links, never for search-only navigation.
function canUseViewTransition(
  currentPath: string,
  targetPath: string,
): boolean {
  return (
    currentPath !== targetPath &&
    typeof document.startViewTransition === "function" &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function isRouteActive(pathname: string, targetPath: string): boolean {
  if (targetPath === "/") return pathname === "/";
  return pathname === targetPath || pathname.startsWith(`${targetPath}/`);
}

export function BottomNavigation({
  pathname,
  editing,
  rail = false,
  onNavigate,
}: BottomNavigationProps) {
  const { modules } = useModules();
  const order = useSurfaceLayout("navigation");

  const visibleItems = order
    .map((path) => NAV_ITEMS_BY_PATH.get(path))
    .filter((item): item is (typeof NAV_ITEMS)[number] => {
      if (!item) return false;
      const mod = moduleForPath(item.to);
      return !mod || Boolean(modules[mod.id]);
    });

  const activeIndex = visibleItems.findIndex((item) =>
    isRouteActive(pathname, item.to),
  );
  const navCount = Math.max(1, visibleItems.length);

  const navStyle: NavStyleVars = {
    gridTemplateColumns: `repeat(${navCount}, minmax(0, 1fr))`,
    "--nav-count": navCount,
    "--nav-index": Math.max(0, activeIndex),
  };

  function handleReorder(nextOrder: string[]) {
    try {
      reorderSurface("navigation", nextOrder);
    } catch {
      toast.error("Não foi possível salvar a navegação.");
    }
  }

  if (rail)
    return (
      <nav aria-label="Navegação principal" className="grid gap-1">
        {visibleItems.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            onClick={onNavigate}
            className={
              "flex min-h-10 items-center gap-2.5 rounded-lg px-2 text-[13px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-neutral-400 " +
              (isRouteActive(pathname, to) ||
              (to === "/faith" && pathname.startsWith("/fe/"))
                ? "bg-white/10 text-neutral-100 font-medium"
                : "text-neutral-300 hover:bg-white/5")
            }
            activeOptions={{ exact: to === "/" }}
          >
            <Icon className="size-4 text-neutral-400" />
            {label}
          </Link>
        ))}
      </nav>
    );
  return (
    <LayoutSortable
      order={visibleItems.map((item) => item.to)}
      onChange={handleReorder}
    >
      <nav
        aria-label="Navegação principal"
        style={navStyle}
        data-sliding={!editing && activeIndex >= 0 ? "true" : undefined}
        className="jardim-nav fixed grid border border-border bg-card/95 backdrop-blur-xl"
      >
        {visibleItems.map(({ to, label, icon: Icon }) => (
          <LayoutItem
            key={to}
            id={to}
            label={label}
            enabled={editing}
            compact
            className="min-w-0"
          >
            <Link
              to={to}
              viewTransition={canUseViewTransition(pathname, to)}
              activeOptions={{ exact: to === "/", includeSearch: false }}
              activeProps={{ className: "jardim-nav-active" }}
              inactiveProps={{ className: "text-muted-foreground" }}
              className="jardim-nav-link flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-lg text-[10px]"
            >
              <Icon className="size-5" />
              {label}
            </Link>
          </LayoutItem>
        ))}
      </nav>
    </LayoutSortable>
  );
}
