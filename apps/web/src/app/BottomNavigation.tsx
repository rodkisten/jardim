
import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
} from "react"
import { DropdownMenu as Dropdown } from "radix-ui"
import { Link } from "@tanstack/react-router"
import {
  AnimatePresence,
  LayoutGroup,
  MotionConfig,
  motion,
  useReducedMotion,
  type Transition,
} from "motion/react"
import {
  AudioLines,
  BookOpen,
  CalendarDays,
  Cross,
  House,
  Heart,
  Layers,
  Plus,
  LibraryBig,
} from "lucide-react"
import { toast } from "sonner"

import {
  LayoutItem,
  LayoutSortable,
} from "../components/LayoutSortable"
import {
  moduleForPath,
  useModules,
} from "../hooks/useModules"
import {
  reorderSurface,
  useSurfaceLayout,
} from "../hooks/useSurfaceLayout"

// ─────────────────────────────────────────────
// LIQUID GLASS · ULTRA CLEAR
// ─────────────────────────────────────────────

export const liquidGlassSurface = [
  "isolate",
  "border border-white/[.19]",

  // Optical transmission
  "bg-[color-mix(in_srgb,var(--background)_11%,transparent)]",
  "backdrop-blur-[12px]",
  "backdrop-saturate-[1.8]",

  // Surface illumination
  "bg-[image:radial-gradient(ellipse_at_12%_0%,rgba(255,255,255,.0132),transparent_48%)]",

  // Optical thickness
  "shadow-[0_2px_5px_#0002,0_10px_25px_#0003,inset_0_1px_1px_rgba(255,255,255,.06),inset_0_-1px_2px_rgba(255,255,255,.03),inset_0_0_9px_rgba(255,255,255,.0096)]",

  // Specular rim
  "before:pointer-events-none",
  "before:absolute before:inset-0",
  "before:rounded-[inherit]",
  "before:p-[1.5px]",
  "before:content-['']",
  "before:opacity-[.06]",
  "before:bg-[conic-gradient(from_25deg,transparent,#fff9,transparent_27%,#fff3_44%,#fffc_58%,transparent_77%,#fff9)]",
  "before:[mask-image:linear-gradient(#fff_0_0),linear-gradient(#fff_0_0)]",
  "before:[mask-clip:content-box,border-box]",
  "before:[mask-composite:exclude]",

  // Progressive enhancement
  "supports-[not(backdrop-filter:blur(1px))]:bg-background/95",
  "contrast-more:bg-background/95",
].join(" ")

// ─────────────────────────────────────────────
// LIQUID MOTION · PHYSICS
// ─────────────────────────────────────────────

const LIQUID_SPRING = {
  type: "spring",
  stiffness: 340,
  damping: 28,
  mass: 0.8,
} satisfies Transition

const PRESS_SPRING = {
  type: "spring",
  stiffness: 560,
  damping: 26,
  mass: 0.55,
} satisfies Transition

const SELECTION_SPRING = {
  type: "spring",
  stiffness: 420,
  damping: 32,
  mass: 0.75,
} satisfies Transition

const MENU_SPRING = {
  type: "spring",
  stiffness: 360,
  damping: 25,
  mass: 0.7,
} satisfies Transition

const PRESS_TARGET = {
  scaleX: 0.84,
  scaleY: 0.91,
  y: 1,
}

const MotionLink = motion.create(Link)

// ─────────────────────────────────────────────
// NAVIGATION CONTRACT
// ─────────────────────────────────────────────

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
  { to: "/life", label: "LIFE", icon: Heart },
  {
    to: "/timeline",
    label: "Timeline",
    icon: CalendarDays,
  },
  { to: "/diary", label: "Diário", icon: BookOpen },
  { to: "/capsules", label: "Cápsulas", icon: Layers },
  { to: "/faith", label: "Fé", icon: Cross },
  { to: "/acervo", label: "Acervo", icon: LibraryBig },
  { to: "/studio", label: "Studio", icon: AudioLines },
] as const

type NavItem = (typeof NAV_ITEMS)[number]

const NAV_ITEMS_BY_PATH = new Map<string, NavItem>(
  NAV_ITEMS.map((item) => [item.to, item]),
)

function isRouteActive(
  pathname: string,
  targetPath: string,
): boolean {
  if (targetPath === "/faith" && pathname.startsWith("/fe/")) {
    return true
  }

  if (targetPath === "/") return pathname === "/"

  return (
    pathname === targetPath ||
    pathname.startsWith(`${targetPath}/`)
  )
}

// ─────────────────────────────────────────────
// RESPONSIVE SLOT MEASUREMENT
// ─────────────────────────────────────────────

function useNavigationSlots(enabled: boolean) {
  const [slots, setSlots] = useState(7)

  useEffect(() => {
    if (!enabled) return

    function measure() {
      const width = Math.min(window.innerWidth - 88, 448)
      const available = Math.max(0, width - 12)

      setSlots(
        Math.max(1, Math.floor((available + 4) / 52)),
      )
    }

    measure()

    window.addEventListener("resize", measure)

    return () => {
      window.removeEventListener("resize", measure)
    }
  }, [enabled])

  return slots
}

// ─────────────────────────────────────────────
// LIQUID SELECTION INDICATOR
// ─────────────────────────────────────────────

function LiquidSelection() {
  const reducedMotion = useReducedMotion()

  return (
    <motion.span
      layoutId="liquid-navigation-selection"
      initial={false}
      transition={
        reducedMotion
          ? { duration: 0 }
          : SELECTION_SPRING
      }
      aria-hidden
      className={[
        "pointer-events-none absolute inset-0",
        "rounded-full bg-white/[.14]",
        "border border-white/[.08]",
        "shadow-[inset_0_1px_1px_#ffffff26,inset_0_-1px_1px_#ffffff0d]",
      ].join(" ")}
    />
  )
}

// ─────────────────────────────────────────────
// LIQUID NAVIGATION ITEM
// ─────────────────────────────────────────────

interface LiquidNavItemProps {
  item: NavItem
  active: boolean
  index: number
  onNavigate?: () => void
}

function LiquidNavItem({
  item,
  active,
  index,
  onNavigate,
}: LiquidNavItemProps) {
  const reducedMotion = useReducedMotion()
  const Icon = item.icon

  return (
    <motion.div
      layout="position"
      initial={
        reducedMotion
          ? false
          : { opacity: 0, scale: 0.6, x: -12 }
      }
      animate={{
        opacity: 1,
        scale: 1,
        x: 0,
      }}
      exit={{
        opacity: 0,
        scale: reducedMotion ? 1 : 0.6,
        x: reducedMotion ? 0 : -10,
      }}
      transition={{
        ...LIQUID_SPRING,
        delay: reducedMotion ? 0 : index * 0.025,
        opacity: { duration: 0.16 },
      }}
      className="relative h-12 min-w-0 flex-1"
    >
      <MotionLink
        to={item.to}
        aria-label={item.label}
        aria-current={active ? "page" : undefined}
        onClick={onNavigate}
        viewTransition={false}
        whileTap={
          reducedMotion ? undefined : PRESS_TARGET
        }
        transition={PRESS_SPRING}
        className={[
          "relative flex size-full items-center",
          "justify-center rounded-full",
          "touch-manipulation select-none",
          "outline-none focus-visible:ring-2",
          "focus-visible:ring-ring",
          active ? "text-primary" : "text-foreground/75",
        ].join(" ")}
      >
        {active && <LiquidSelection />}

        <motion.span
          initial={false}
          animate={{
            scale: reducedMotion ? 1 : active ? 1.08 : 1,
            y: reducedMotion ? 0 : active ? -0.5 : 0,
          }}
          transition={SELECTION_SPRING}
          className="relative z-10 grid place-items-center"
        >
          <Icon
            className="size-6 shrink-0"
            strokeWidth={active ? 2.5 : 1.7}
          />
        </motion.span>
      </MotionLink>
    </motion.div>
  )
}

// ─────────────────────────────────────────────
// LIQUID DROPDOWN
// ─────────────────────────────────────────────

interface LiquidMenuProps {
  items: readonly NavItem[]
  pathname: string
  compact: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  onNavigate?: () => void
}

function LiquidMenu({
  items,
  pathname,
  compact,
  open,
  onOpenChange,
  onNavigate,
}: LiquidMenuProps) {
  const reducedMotion = useReducedMotion()

  return (
    <Dropdown.Root
      open={open}
      onOpenChange={onOpenChange}
    >
      <Dropdown.Trigger asChild>
        <motion.button
          type="button"
          aria-label={
            compact ? "Abrir navegação" : "Mais seções"
          }
          whileTap={
            reducedMotion ? undefined : PRESS_TARGET
          }
          transition={PRESS_SPRING}
          className={[
            "relative grid size-12 shrink-0",
            "place-items-center rounded-full",
            "text-foreground touch-manipulation",
            "outline-none focus-visible:ring-2",
            "focus-visible:ring-ring",
          ].join(" ")}
        >
          <motion.span
            initial={false}
            animate={{
              opacity: open ? 1 : 0,
              scale: reducedMotion ? 1 : open ? 1 : 0.7,
            }}
            transition={LIQUID_SPRING}
            aria-hidden
            className={[
              "pointer-events-none absolute inset-0",
              "rounded-full bg-white/10",
            ].join(" ")}
          />

          <motion.span
            initial={false}
            animate={{
              rotate: open ? 45 : 0,
              scale: reducedMotion ? 1 : open ? 1.08 : 1,
            }}
            transition={PRESS_SPRING}
            className="relative grid place-items-center"
          >
            <Plus className="size-6" strokeWidth={1.8} />
          </motion.span>
        </motion.button>
      </Dropdown.Trigger>

      <AnimatePresence>
        {open && (
          <Dropdown.Portal forceMount>
            <Dropdown.Content
              forceMount
              asChild
              side="top"
              align={compact ? "start" : "end"}
              sideOffset={12}
              collisionPadding={12}
            >
              <motion.div
                initial={
                  reducedMotion
                    ? { opacity: 0 }
                    : {
                        opacity: 0,
                        scaleX: 0.72,
                        scaleY: 0.55,
                        y: 12,
                      }
                }
                animate={{
                  opacity: 1,
                  scaleX: 1,
                  scaleY: 1,
                  y: 0,
                }}
                exit={{
                  opacity: 0,
                  scaleX: reducedMotion ? 1 : 0.85,
                  scaleY: reducedMotion ? 1 : 0.75,
                  y: reducedMotion ? 0 : 8,
                  transition: {
                    duration: reducedMotion ? 0 : 0.15,
                    ease: "easeIn",
                  },
                }}
                transition={MENU_SPRING}
                className={[
                  liquidGlassSurface,
                  "relative z-[100] min-w-48",
                  "rounded-3xl p-2 outline-none",
                  "origin-[var(--radix-dropdown-menu-content-transform-origin)]",
                  "data-[state=closed]:pointer-events-none",
                ].join(" ")}
              >
                {items.map((item, index) => (
                  <LiquidMenuItem
                    key={item.to}
                    item={item}
                    index={index}
                    active={isRouteActive(
                      pathname,
                      item.to,
                    )}
                    onNavigate={onNavigate}
                  />
                ))}
              </motion.div>
            </Dropdown.Content>
          </Dropdown.Portal>
        )}
      </AnimatePresence>
    </Dropdown.Root>
  )
}

function LiquidMenuItem({
  item,
  active,
  index,
  onNavigate,
}: LiquidNavItemProps) {
  const reducedMotion = useReducedMotion()
  const Icon = item.icon

  return (
    <Dropdown.Item asChild>
      <MotionLink
        to={item.to}
        onClick={onNavigate}
        viewTransition={false}
        aria-current={active ? "page" : undefined}
        initial={
          reducedMotion
            ? false
            : { opacity: 0, y: 8, scale: 0.95 }
        }
        animate={{
          opacity: 1,
          y: 0,
          scale: 1,
        }}
        whileTap={
          reducedMotion
            ? undefined
            : { scaleX: 0.96, scaleY: 0.93 }
        }
        transition={{
          ...PRESS_SPRING,
          delay: reducedMotion ? 0 : index * 0.025,
        }}
        className={[
          "flex items-center gap-3 rounded-2xl",
          "px-4 py-3 text-sm outline-none",
          "touch-manipulation select-none",
          "data-[highlighted]:bg-white/15",
          active ? "text-primary" : "text-foreground",
        ].join(" ")}
      >
        <Icon className="size-5 shrink-0" />

        <span className="min-w-0 flex-1">
          {item.label}
        </span>

        {active && (
          <motion.span
            initial={
              reducedMotion ? false : { scale: 0 }
            }
            animate={{ scale: 1 }}
            transition={PRESS_SPRING}
            className="size-1.5 rounded-full bg-primary"
          />
        )}
      </MotionLink>
    </Dropdown.Item>
  )
}

// ─────────────────────────────────────────────
// FLOATING LIQUID NAVIGATION
// ─────────────────────────────────────────────

interface FloatingNavigationProps {
  items: readonly NavItem[]
  pathname: string
  collapsed: boolean
  onNavigate?: () => void
}

function FloatingNavigation({
  items,
  pathname,
  collapsed,
  onNavigate,
}: FloatingNavigationProps) {
  const reducedMotion = useReducedMotion()
  const groupId = useId()
  const slots = useNavigationSlots(true)
  const [menuOpen, setMenuOpen] = useState(false)

  const count =
    slots >= items.length
      ? items.length
      : Math.max(0, slots - 1)

  const shown = items.slice(0, count)
  const hidden = items.slice(count)

  const showMenu =
    collapsed || hidden.length > 0 || menuOpen

  const menuItems = collapsed ? items : hidden

  const activeHidden = menuItems.some((item) =>
    isRouteActive(pathname, item.to),
  )

  useEffect(() => {
    if (!collapsed && hidden.length === 0) {
      setMenuOpen(false)
    }
  }, [collapsed, hidden.length])

  return (
    <MotionConfig
      reducedMotion="user"
      transition={LIQUID_SPRING}
    >
      <LayoutGroup id={groupId}>
        <motion.nav
          aria-label="Navegação principal"
          initial={false}
          animate={{
            width: collapsed
              ? "60px"
              : "min(calc(100% - 5.5rem), 28rem)",
          }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : LIQUID_SPRING
          }
          className={[
            liquidGlassSurface,
            "fixed z-50 flex h-[60px]",
            "items-center rounded-[32px] p-1.5",
            "bottom-[max(0.75rem,env(safe-area-inset-bottom))]",
            "left-[max(0.75rem,calc((100%_-_48rem)/2_+_0.75rem))]",
          ].join(" ")}
        >
          <motion.div
            initial={false}
            animate={{
              opacity: collapsed ? 0 : 1,
              flexGrow: collapsed ? 0 : 1,
              flexBasis: 0,
            }}
            transition={{
              ...LIQUID_SPRING,
              opacity: {
                duration: reducedMotion ? 0 : 0.18,
              },
            }}
            inert={collapsed}
            aria-hidden={collapsed}
            className={[
              "flex min-w-0 items-center",
              "gap-1 overflow-hidden",
            ].join(" ")}
          >
            <AnimatePresence initial={false}>
              {!collapsed &&
                shown.map((item, index) => (
                  <LiquidNavItem
                    key={item.to}
                    item={item}
                    index={index}
                    active={isRouteActive(
                      pathname,
                      item.to,
                    )}
                    onNavigate={onNavigate}
                  />
                ))}
            </AnimatePresence>
          </motion.div>

          {showMenu && (
            <motion.div
              layout="position"
              initial={false}
              transition={LIQUID_SPRING}
              className="relative shrink-0 rounded-full"
            >
              {activeHidden && <LiquidSelection />}

              <LiquidMenu
                items={menuItems}
                pathname={pathname}
                compact={collapsed}
                open={menuOpen}
                onOpenChange={setMenuOpen}
                onNavigate={onNavigate}
              />
            </motion.div>
          )}
        </motion.nav>
      </LayoutGroup>
    </MotionConfig>
  )
}

// ─────────────────────────────────────────────
// RAIL NAVIGATION
// ─────────────────────────────────────────────

interface RailNavigationProps {
  items: readonly NavItem[]
  pathname: string
  onNavigate?: () => void
}

function RailNavigation({
  items,
  pathname,
  onNavigate,
}: RailNavigationProps) {
  const reducedMotion = useReducedMotion()

  return (
    <nav
      aria-label="Navegação principal"
      className="grid gap-1"
    >
      {items.map(({ to, label, icon: Icon }) => {
        const active = isRouteActive(pathname, to)

        return (
          <MotionLink
            key={to}
            to={to}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            activeOptions={{ exact: to === "/" }}
            whileTap={
              reducedMotion
                ? undefined
                : { scale: 0.97 }
            }
            transition={PRESS_SPRING}
            className={[
              "flex min-h-10 items-center gap-2.5",
              "rounded-lg px-2 text-[13px]",
              "focus-visible:outline-2",
              "focus-visible:outline-neutral-400",
              active
                ? "bg-white/10 font-medium text-primary"
                : "text-neutral-300 hover:bg-white/5",
            ].join(" ")}
          >
            <Icon className="size-4" />
            {label}
          </MotionLink>
        )
      })}
    </nav>
  )
}

// ─────────────────────────────────────────────
// EDITABLE NAVIGATION
// ─────────────────────────────────────────────

interface EditableNavigationProps {
  items: readonly NavItem[]
  pathname: string
}

function EditableNavigation({
  items,
  pathname,
}: EditableNavigationProps) {
  const navCount = Math.max(1, items.length)

  const activeIndex = items.findIndex((item) =>
    isRouteActive(pathname, item.to),
  )

  const navStyle: NavStyleVars = {
    gridTemplateColumns: `repeat(${navCount}, minmax(0, 1fr))`,
    "--nav-count": navCount,
    "--nav-index": Math.max(0, activeIndex),
  }

  function handleReorder(nextOrder: string[]) {
    try {
      reorderSurface("navigation", nextOrder)
    } catch {
      toast.error(
        "Não foi possível salvar a navegação.",
      )
    }
  }

  return (
    <LayoutSortable
      order={items.map((item) => item.to)}
      onChange={handleReorder}
    >
      <nav
        aria-label="Navegação principal"
        style={navStyle}
        className={[
          "jardim-nav fixed grid",
          "border border-border",
          "bg-card/95 backdrop-blur-xl",
        ].join(" ")}
      >
        {items.map(({ to, label, icon: Icon }) => {
          const active = isRouteActive(pathname, to)

          return (
            <LayoutItem
              key={to}
              id={to}
              label={label}
              enabled
              compact
              className="min-w-0"
            >
              <Link
                to={to}
                viewTransition={false}
                activeOptions={{
                  exact: to === "/",
                  includeSearch: false,
                }}
                aria-current={
                  active ? "page" : undefined
                }
                className={[
                  "jardim-nav-link flex min-h-11",
                  "flex-col items-center justify-center",
                  "gap-0.5 rounded-lg text-[10px]",
                  active
                    ? "text-primary"
                    : "text-muted-foreground",
                ].join(" ")}
              >
                <Icon className="size-5" />
                {label}
              </Link>
            </LayoutItem>
          )
        })}
      </nav>
    </LayoutSortable>
  )
}

// ─────────────────────────────────────────────
// PUBLIC COMPONENT
// ─────────────────────────────────────────────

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
    .filter((item): item is NavItem => {
      if (!item) return false

      const mod = moduleForPath(item.to)

      return !mod || Boolean(modules[mod.id])
    })

  if (rail) {
    return (
      <RailNavigation
        items={visibleItems}
        pathname={pathname}
        onNavigate={onNavigate}
      />
    )
  }

  if (editing) {
    return (
      <EditableNavigation
        items={visibleItems}
        pathname={pathname}
      />
    )
  }

  return (
    <FloatingNavigation
      items={visibleItems}
      pathname={pathname}
      collapsed={collapsed}
      onNavigate={onNavigate}
    />
  )
}
