import { useEffect, useRef, useState, type CSSProperties } from "react"
import { DropdownMenu as Dropdown } from "radix-ui"
import { Link } from "@tanstack/react-router"
import {
  AudioLines,
  BookOpen,
  CalendarDays,
  Cross,
  House,
  Layers,
  Plus,
  LibraryBig,
} from "lucide-react"
import { toast } from "sonner"
import "./glass-motion.css"
import { liquidGlassSurface } from "./liquid-glass"

import { LayoutItem, LayoutSortable } from "../components/LayoutSortable"
import { moduleForPath, useModules } from "../hooks/useModules"
import { reorderSurface, useSurfaceLayout } from "../hooks/useSurfaceLayout"

interface BottomNavigationProps {
  pathname: string
  editing: boolean
  rail?: boolean
  collapsed?: boolean
  onNavigate?: () => void
}

interface NavStyleVars extends CSSProperties {
  "--nav-count": number
  "--nav-index": number
}

const NAV_ITEMS = [
  { to: "/", label: "Hoje", icon: House },
  { to: "/timeline", label: "Timeline", icon: CalendarDays },
  { to: "/diary", label: "Diário", icon: BookOpen },
  { to: "/capsules", label: "Cápsulas", icon: Layers },
  { to: "/faith", label: "Fé", icon: Cross },
  { to: "/acervo", label: "Acervo", icon: LibraryBig },
  { to: "/studio", label: "Studio", icon: AudioLines },
] as const

const NAV_ITEMS_BY_PATH = new Map(NAV_ITEMS.map((item) => [item.to, item]))

function isRouteActive(pathname: string, targetPath: string): boolean {
  if (targetPath === "/faith" && pathname.startsWith("/fe/")) return true
  if (targetPath === "/") return pathname === "/"
  return pathname === targetPath || pathname.startsWith(`${targetPath}/`)
}

export function BottomNavigation({
  pathname,
  editing,
  rail = false,
  collapsed = false,
  onNavigate,
}: BottomNavigationProps) {
  const { modules } = useModules()
  const order = useSurfaceLayout("navigation")

  const visibleItems = order
    .map((path) => NAV_ITEMS_BY_PATH.get(path))
    .filter((item): item is (typeof NAV_ITEMS)[number] => {
      if (!item) return false
      const mod = moduleForPath(item.to)
      return !mod || Boolean(modules[mod.id])
    })

  const [menuOpen, setMenuOpen] = useState(false)
  const navRef = useRef<HTMLElement>(null)
  const [slots, setSlots] = useState<number>(7)
  useEffect(() => {
    const node = navRef.current
    if (!node || rail || editing) return
    const measure = () =>
      setSlots(
        Math.max(
          1,
          Math.floor((Math.min(window.innerWidth - 88, 448) - 8) / 52),
        ),
      )
    measure()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [rail, editing])
  const activeIndex = visibleItems.findIndex((item) =>
    isRouteActive(pathname, item.to),
  )
  const navCount = Math.max(1, visibleItems.length)

  const navStyle: NavStyleVars = {
    gridTemplateColumns: `repeat(${navCount}, minmax(0, 1fr))`,
    "--nav-count": navCount,
    "--nav-index": Math.max(0, activeIndex),
  }

  function handleReorder(nextOrder: string[]) {
    try {
      reorderSurface("navigation", nextOrder)
    } catch {
      toast.error("Não foi possível salvar a navegação.")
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
                ? "bg-white/10 text-primary font-medium"
                : "text-neutral-300 hover:bg-white/5")
            }
            activeOptions={{ exact: to === "/" }}
          >
            <Icon className="size-4" />
            {label}
          </Link>
        ))}
      </nav>
    )
  if (!editing) {
    const count =
      slots >= visibleItems.length
        ? visibleItems.length
        : Math.max(0, slots - 1)
    const shown = visibleItems.slice(0, count),
      hidden = visibleItems.slice(count)
    const active = (to: string) =>
      isRouteActive(pathname, to) ||
      (to === "/faith" && pathname.startsWith("/fe/"))
    const glass = liquidGlassSurface
    const item =
      "flex h-12 min-w-0 flex-1 items-center justify-center rounded-full transition-[background,color,scale,translate] duration-[420ms] ease-[cubic-bezier(.2,1.6,.4,1)] active:scale-[.82] active:translate-y-px active:duration-100 active:ease-out motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-ring "
    const compact = collapsed
    const menuItems = compact ? visibleItems : hidden
    return (
      <nav
        ref={navRef}
        aria-label="Navegação principal"
        className={
          "fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-[max(0.75rem,calc((100%_-_48rem)/2_+_0.75rem))] z-50 flex h-[60px] items-center rounded-full p-1.5 transition-[width,box-shadow] duration-[560ms] ease-[cubic-bezier(.22,1.12,.36,1)] motion-reduce:transition-none " +
          glass +
          (compact ? " w-[60px]" : " w-[min(calc(100%_-_5.5rem),28rem)]")
        }
      >
        <div
          inert={compact}
          aria-hidden={compact}
          className={
            "flex min-w-0 items-center gap-1 overflow-hidden transition-[flex-basis,opacity,scale] duration-[420ms] ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none " +
            (compact
              ? "basis-0 scale-75 opacity-0"
              : "flex-1 basis-auto scale-100 opacity-100")
          }
        >
          {shown.map(({ to, label, icon: Icon }, index) => (
            <Link
              key={to}
              to={to}
              aria-label={label}
              aria-current={active(to) ? "page" : undefined}
              style={{ transitionDelay: compact ? "0ms" : `${index * 24}ms` }}
              onClick={onNavigate}
              viewTransition={false}
              className={
                item +
                (active(to) ? "bg-white/15 text-primary" : "text-foreground/75")
              }
            >
              <Icon
                className={
                  "size-6 shrink-0 transition-[opacity,scale,translate] duration-300 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none " +
                  (compact
                    ? "opacity-0 scale-50 -translate-x-4"
                    : "opacity-100 scale-100 translate-x-0")
                }
                style={{
                  transitionDelay: `${compact ? index * 18 : (shown.length - index - 1) * 24}ms`,
                }}
                strokeWidth={active(to) ? 2.5 : 1.7}
              />
            </Link>
          ))}
        </div>
        {(compact || hidden.length > 0 || menuOpen) && (
          <Dropdown.Root open={menuOpen} onOpenChange={setMenuOpen}>
            <Dropdown.Trigger
              aria-label={compact ? "Abrir navegação" : "Mais seções"}
              className="grid size-12 shrink-0 place-items-center rounded-full text-foreground transition-transform duration-[420ms] ease-[cubic-bezier(.2,1.6,.4,1)] active:scale-[.8] active:duration-100"
            >
              <Plus
                className={
                  "size-6 transition-transform duration-300 motion-reduce:transition-none " +
                  (menuOpen ? "rotate-45" : "rotate-0")
                }
              />
            </Dropdown.Trigger>
            <Dropdown.Portal>
              <Dropdown.Content
                side="top"
                align={compact ? "start" : "end"}
                sideOffset={12}
                collisionPadding={12}
                className={
                  glass +
                  " z-[100] min-w-48 rounded-3xl p-2 outline-none origin-bottom-left data-[state=open]:animate-[jardim-glass-open_380ms_cubic-bezier(.2,1.35,.4,1)_both] data-[state=closed]:animate-[jardim-glass-close_180ms_cubic-bezier(.4,0,1,1)_both] motion-reduce:animate-none"
                }
              >
                {(menuOpen && collapsed ? visibleItems : menuItems).map(
                  ({ to, label, icon: Icon }) => (
                    <Dropdown.Item key={to} asChild>
                      <Link
                        to={to}
                        onClick={onNavigate}
                        aria-current={active(to) ? "page" : undefined}
                        className={
                          "flex items-center gap-3 rounded-2xl px-4 py-3 text-sm outline-none data-[highlighted]:bg-white/15 " +
                          (active(to) ? "text-primary" : "text-foreground")
                        }
                      >
                        <Icon className="size-5" />
                        {label}
                        {active(to) && (
                          <span className="ml-auto size-1.5 rounded-full bg-primary" />
                        )}
                      </Link>
                    </Dropdown.Item>
                  ),
                )}
              </Dropdown.Content>
            </Dropdown.Portal>
          </Dropdown.Root>
        )}
      </nav>
    )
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
              viewTransition={false}
              activeOptions={{ exact: to === "/", includeSearch: false }}
              aria-current={isRouteActive(pathname, to) ? "page" : undefined}
              className={
                "jardim-nav-link flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-lg text-[10px] " +
                (isRouteActive(pathname, to)
                  ? "text-primary"
                  : "text-muted-foreground")
              }
            >
              <Icon className="size-5" />
              {label}
            </Link>
          </LayoutItem>
        ))}
      </nav>
    </LayoutSortable>
  )
}
