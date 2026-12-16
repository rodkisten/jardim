import { useLiveQuery } from "dexie-react-hooks"
import { studioDb } from "../features/studio/studio-store"
import { useQuery } from "@tanstack/react-query"
import { Link, useRouterState } from "@tanstack/react-router"
import { ChevronDown, ChevronRight, Ellipsis, Flower2 } from "lucide-react"
import { DropdownMenu } from "radix-ui"
import { moduleForPath, useModules } from "../hooks/useModules"
import { validateFaithSearch } from "../react/routes/faith-search"
import { parseTimelineSearch } from "../utils/timeline-context"
import { faithDestinations } from "../features/faith/lib/destinations"
import { useMemories } from "../hooks/useMemories"

const labels = {
  "/timeline": "Timeline",
  "/diary": "Diário",
  "/capsules": "Cápsulas",
  "/search": "Busca",
  "/conflicts": "Conflitos",
  "/faith": "Santuário",
  "/acervo": "Acervo",
  "/astro": "Astrologia",
  "/herbarium": "Herbário",
  "/mood": "Humor",
  "/insights": "Insights",
  "/settings": "Configurações",
  "/integrations": "Integrações",
  "/inbox": "Inbox",
  "/activity": "Atividades",
  "/vault": "Cofre",
  "/lab": "Laboratório",
  "/studio": "Studio",
} as const

function MemoryBreadcrumbs({ pathname }: { pathname: string }) {
  const { memories } = useMemories()
  const context = useRouterState({
    select: (state) => {
      const value = state.location.search.context
      return value && typeof value === "object" && !Array.isArray(value)
        ? parseTimelineSearch(value as Record<string, unknown>)
        : undefined
    },
  })
  const memory = memories.find(
    (item) => "/memories/" + encodeURIComponent(item.id) === pathname,
  )
  return (
    <BreadcrumbTrail
      label={memory?.title?.trim() || "Memória"}
      memory
      context={context}
    />
  )
}

function FaithBreadcrumbs() {
  const { view, date, work } = useRouterState({
    select: (state) => validateFaithSearch(state.location.search),
  })
  const selected = (view === "library" || view === "scripture") && work
  const catalog = useQuery({
    queryKey: ["scriptorium", "catalog"],
    enabled: Boolean(selected),
    queryFn: async ({
      signal,
    }): Promise<{ edition_id: string; title: string }[]> => {
      const response = await fetch("/faith/scriptorium", {
        signal,
        credentials: "same-origin",
      })
      if (!response.ok) throw new Error("Biblioteca indisponível")
      return (await response.json()).items
    },
  })
  const title = selected
    ? catalog.data?.find((item) => item.edition_id === work)?.title
    : undefined
  const destination = faithDestinations({ type: "" }).find(
    (item) => item.id === view,
  )
  return (
    <BreadcrumbTrail
      label={title ?? destination?.title ?? "Santuário"}
      faithSection={title ? destination?.title : undefined}
      faithView={view}
      faithDate={date}
      faithChild={Boolean(destination)}
    />
  )
}

function StudioBreadcrumbs({ pathname }: { pathname: string }) {
  const id = pathname.slice("/studio/".length)
  const recording = useLiveQuery(() => studioDb.recordings.get(id), [id])
  return <BreadcrumbTrail label={recording?.title || "Gravação"} studioChild />
}

export function GardenBreadcrumbs({ pathname }: { pathname: string }) {
  if (pathname.startsWith("/studio/"))
    return <StudioBreadcrumbs pathname={pathname} />
  if (pathname === "/faith") return <FaithBreadcrumbs />
  if (pathname.startsWith("/memories/"))
    return <MemoryBreadcrumbs pathname={pathname} />
  return <BreadcrumbTrail label={labels[pathname as keyof typeof labels]} />
}

function BreadcrumbModuleMenu() {
  const preferences = useModules()
  const visible = (Object.keys(labels) as (keyof typeof labels)[]).filter(
    (to) => {
      const module = moduleForPath(to)
      return !module || preferences.modules[module.id]
    },
  )
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label="Navegar entre módulos"
          className="grid size-7 shrink-0 place-items-center rounded-md transition-colors duration-150 hover:bg-muted focus-visible:outline focus-visible:outline-ring"
        >
          <ChevronDown className="size-3.5" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={6}
          className="z-50 max-h-[60dvh] min-w-44 overflow-y-auto rounded-xl border border-border bg-card p-1 shadow-lg data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 duration-150 motion-reduce:animate-none"
        >
          {visible.map((to) => (
            <DropdownMenu.Item key={to} asChild>
              <Link
                to={to}
                className="block rounded-md px-3 py-2 text-sm outline-none transition-colors focus:bg-muted"
              >
                {labels[to]}
              </Link>
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

function BreadcrumbTrail({
  label,
  memory = false,
  studioChild = false,
  context,
  faithChild = false,
  faithDate,
  faithSection,
  faithView,
}: {
  label?: string
  studioChild?: boolean
  faithChild?: boolean
  faithDate?: string
  faithSection?: string
  faithView?: string
  memory?: boolean
  context?: import("../utils/timeline-context").TimelineSearch
}) {
  if (!label) return null

  return (
    <nav
      aria-label="Localização no Jardim"
      className="min-w-0 px-4 py-2 sm:px-8"
    >
      <ol className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
        <li className="shrink-0">
          <Link
            to="/"
            className="flex items-center gap-1.5 rounded-sm transition-colors duration-150 hover:text-foreground focus-visible:outline focus-visible:outline-ring"
          >
            <Flower2 aria-hidden="true" className="size-3.5" />
            <span className="hidden sm:inline">Jardim</span>
          </Link>
        </li>
        {studioChild && (
          <li className="flex shrink-0 items-center gap-2">
            <ChevronRight aria-hidden="true" className="size-3 opacity-50" />
            <Link
              to="/studio"
              className="transition-colors hover:text-foreground"
            >
              Studio
            </Link>
          </li>
        )}
        {faithChild && (
          <li className="flex shrink-0 items-center gap-2">
            <ChevronRight aria-hidden="true" className="size-3 opacity-50" />
            <Link
              to="/faith"
              search={{ date: faithDate }}
              className="transition-colors hover:text-foreground"
            >
              Santuário
            </Link>
          </li>
        )}
        {faithSection && (
          <li className="flex min-w-0 shrink-0 items-center gap-2">
            <ChevronRight aria-hidden="true" className="size-3 opacity-50" />
            <Link
              to="/faith"
              search={{ view: faithView, date: faithDate }}
              className="max-w-24 truncate transition-colors hover:text-foreground sm:max-w-none"
            >
              {faithSection}
            </Link>
          </li>
        )}
        {memory && (
          <li className="flex shrink-0 items-center gap-2">
            <ChevronRight aria-hidden="true" className="size-3 opacity-50" />
            <Link
              to="/timeline"
              search={context ?? {}}
              className="hidden transition-colors hover:text-foreground sm:inline"
            >
              Timeline
            </Link>
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  aria-label="Mostrar caminho completo"
                  className="grid size-7 place-items-center rounded-md hover:bg-muted sm:hidden"
                >
                  <Ellipsis className="size-4" />
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="start"
                  sideOffset={6}
                  className="z-50 min-w-36 rounded-lg border border-border bg-card p-1 shadow-lg"
                >
                  <DropdownMenu.Item asChild>
                    <Link
                      to="/timeline"
                      search={context ?? {}}
                      className="block rounded px-3 py-2 outline-none focus:bg-muted"
                    >
                      Timeline
                    </Link>
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          </li>
        )}
        <li className="flex min-w-0 items-center gap-2">
          <ChevronRight
            aria-hidden="true"
            className="size-3 shrink-0 opacity-50"
          />
          <span
            aria-current="page"
            title={label}
            className="truncate font-medium text-foreground"
          >
            {label}
          </span>
          {!memory && !faithChild && <BreadcrumbModuleMenu />}
        </li>
      </ol>
    </nav>
  )
}
