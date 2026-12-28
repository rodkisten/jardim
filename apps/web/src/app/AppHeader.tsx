import { Link } from "@tanstack/react-router"
import {
  Flower2,
  ChartNoAxesCombined,
  Inbox as InboxIcon,
  Activity,
  Settings,
  Ellipsis,
  RefreshCw,
} from "lucide-react"
import { DropdownMenu } from "radix-ui"
import { ReaderNavigation } from "./ReaderNavigation"
import { lazy } from "react"
import { BrowserIsland } from "./BrowserIsland"

const JardimCommand = lazy(() => import("../components/JardimCommand").then(m => ({ default: m.JardimCommand })))

export function AppHeader({
  insights,
  pathname = "/",
}: {
  insights: boolean
  pathname?: string
}) {
  return (
    <header className="jardim-header flex items-center gap-1 px-4 pb-1">
      {pathname !== "/" && <ReaderNavigation pathname={pathname} />}
      <Link
        to="/"
        aria-label="Jardim, início"
        className="jardim-brand-link flex items-center gap-1.5"
      >
        <Flower2 className="size-5" />
        <span className="jardim-editorial jardim-brand-title">jardim.</span>
      </Link>
      <BrowserIsland><JardimCommand /></BrowserIsland>
      {insights && (
        <Link
          to="/insights"
          aria-label="Insights"
          className="p-2 text-muted-foreground"
        >
          <ChartNoAxesCombined className="size-5" />
        </Link>
      )}
      <Link
        to="/activity"
        aria-label="Observatório de atividades"
        className="p-2 text-muted-foreground"
      >
        <Activity className="size-5" />
      </Link>
      {/*<Link
        to="/inbox"
        aria-label="Inbox"
        className="p-2 text-muted-foreground"
      >
        <InboxIcon className="size-5" />
      </Link>*/}
      <button
        type="button"
        aria-label="Verificar atualização do Jardim"
        title="Atualizar Jardim"
        className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted"
        onClick={() => window.dispatchEvent(new Event("jardim:check-update"))}
      >
        <RefreshCw className="size-4" />
      </button>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <button
            type="button"
            aria-label="Mais opções"
            className="grid size-10 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted"
          >
            <Ellipsis className="size-5" />
          </button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={6}
            className="z-50 min-w-44 rounded-xl border border-border bg-card p-1 shadow-lg"
          >
            <DropdownMenu.Item asChild>
              <Link
                to="/settings"
                className="flex items-center gap-2 rounded-md px-3 py-2 text-sm outline-none focus:bg-muted"
              >
                <Settings className="size-4" /> Configurações
              </Link>
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </header>
  )
}
