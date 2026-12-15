import { useEffect, useRef, useState, type CSSProperties } from "react";
import { DropdownMenu as Dropdown } from "radix-ui";
import { Link } from "@tanstack/react-router";
import {
  AudioLines,
  BookOpen,
  CalendarDays,
  Cross,
  House,
  Layers,
  Plus,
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

  const navRef = useRef<HTMLElement>(null);
  const [slots, setSlots] = useState<number>(7);
  useEffect(() => {
    const node = navRef.current;
    if (!node || rail || editing) return;
    const measure = () => setSlots(Math.max(1, Math.floor((node.clientWidth - 12 + 4) / 52)));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [rail, editing]);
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
  if (!editing) {
    const count = slots >= visibleItems.length ? visibleItems.length : Math.max(0, slots - 1);
    const shown = visibleItems.slice(0, count), hidden = visibleItems.slice(count);
    const active = (to: string) => isRouteActive(pathname, to) || (to === "/faith" && pathname.startsWith("/fe/"));
    const glass = "border border-border/70 bg-card/75 shadow-[inset_0_1px_1px_rgba(255,255,255,.12),0_12px_36px_rgba(0,0,0,.25)] backdrop-blur-2xl backdrop-saturate-150";
    const item = "flex min-h-12 min-w-0 flex-1 items-center justify-center rounded-full transition-[background,color,transform] active:scale-90 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-ring ";
    return <nav ref={navRef} aria-label="Navegação principal" className={"jardim-nav fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 z-50 flex w-[calc(100%-1.5rem)] max-w-[28rem] -translate-x-1/2 gap-1 !rounded-full !p-1.5 "+glass}>
      {shown.map(({to,label,icon:Icon})=><Link key={to} to={to} aria-label={label} aria-current={active(to)?"page":undefined} onClick={onNavigate} viewTransition={canUseViewTransition(pathname,to)} className={item+(active(to)?"bg-foreground/10 text-foreground":"text-muted-foreground")}><Icon className="size-6" strokeWidth={active(to)?2.5:1.7}/></Link>)}
      {hidden.length>0&&<Dropdown.Root><Dropdown.Trigger aria-label="Mais seções" className={item+(hidden.some(s=>active(s.to))?"bg-foreground/10 text-foreground":"text-muted-foreground")}><Plus className="size-6"/></Dropdown.Trigger><Dropdown.Portal><Dropdown.Content side="top" align="end" sideOffset={12} collisionPadding={12} className={glass+" z-[100] min-w-48 rounded-3xl p-2 outline-none"}>{hidden.map(({to,label,icon:Icon})=><Dropdown.Item key={to} asChild><Link to={to} onClick={onNavigate} className="flex items-center gap-3 rounded-2xl px-4 py-3 text-sm outline-none data-[highlighted]:bg-foreground/10"><Icon className="size-5"/>{label}{active(to)&&<span className="ml-auto size-1.5 rounded-full bg-primary"/>}</Link></Dropdown.Item>)}</Dropdown.Content></Dropdown.Portal></Dropdown.Root>}
    </nav>;
  }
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
