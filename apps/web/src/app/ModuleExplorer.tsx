import { Link, useNavigate } from "@tanstack/react-router"
import { Compass, MoonStar, BookOpen, Heart, Settings } from "lucide-react"
import { useModules } from "../hooks/useModules"

export function ModuleExplorer({ exploring }: { exploring: boolean }) {
  const preferences = useModules()
  const navigate = useNavigate()
  const toggleExplorer = () =>
    void navigate({
      to: ".",
      search: (old: Record<string, unknown>) => ({
        ...old,
        overlay: exploring ? undefined : ("modules" as const),
      }),
    })
  return (
    <div className="jardim-explore fixed">
      <button
        type="button"
        aria-expanded={exploring}
        onClick={toggleExplorer}
        aria-label="Explorar módulos"
        className="grid size-11 place-items-center rounded-full border border-border bg-card text-foreground shadow-lg"
      >
        <Compass className="size-5" />
      </button>
      {exploring && (
        <div className="jardim-motion-reveal absolute bottom-full right-0 mb-2 w-52 space-y-1 rounded-2xl border border-border bg-card p-2 shadow-xl">
          <Link
            to="/life"
            className="flex items-center gap-2 rounded-lg p-3 text-sm hover:bg-muted"
          >
            <Heart className="size-4 text-primary" /> LIFE
          </Link>
          {preferences.modules.astro && (
            <Link
              to="/astro"
              className="flex items-center gap-2 rounded-lg p-3 text-sm hover:bg-muted"
            >
              <MoonStar className="size-4 text-primary" /> Astro
            </Link>
          )}
          {preferences.modules.herbarium && (
            <Link
              to="/herbarium"
              className="flex items-center gap-2 rounded-lg p-3 text-sm hover:bg-muted"
            >
              <BookOpen className="size-4 text-primary" /> Herbário
            </Link>
          )}
          {preferences.modules.mood && (
            <Link
              to="/mood"
              className="flex items-center gap-2 rounded-lg p-3 text-sm hover:bg-muted"
            >
              <Heart className="size-4 text-primary" /> Clima interior
            </Link>
          )}
          <Link
            to="/settings"
            search={{ section: "organization" }}
            className="flex items-center gap-2 rounded-lg p-3 text-sm hover:bg-muted"
          >
            <Settings className="size-4 text-primary" /> Organizar módulos
          </Link>
        </div>
      )}
    </div>
  )
}
