import { homeAmbientStyle, homeAmbientClass } from "../components/home-ambient"
import { LayoutEditToggle } from "../../../components/LayoutEditToggle"
import { LayoutSortable, LayoutItem } from "../../../components/LayoutSortable"
import {
  reorderWidgets,
  widgets as widgetDefinitions,
} from "../../../hooks/useModules"
import { Link } from "@tanstack/react-router"
import { useHomeDashboard } from "../hooks/useHomeDashboard"
import { homePanels } from "../components/HomePanels"
import { HomeHero } from "../components/HomeHero"
export function Home({ heading, dimensionCards }: { heading?: import("react").ReactNode; dimensionCards?: import("../components/HomeDimensions").DimensionCards } = {}) {
  const dashboard = useHomeDashboard()
  const { now, modules, order, sizes, editing, layoutError, setLayoutError } =
    dashboard
  const panels = homePanels(dashboard, dimensionCards)
  return (
    <div className="space-y-4">
      <HomeHero
        heading={heading}
        now={now}
        diary={modules.diary}
        weather={dashboard.widgets.weather}
      />
      <div className="flex items-center justify-between">
        <LayoutEditToggle />
        <Link
          to="/settings"
          search={{ section: "organization" }}
          className="text-xs text-muted-foreground underline"
        >
          Personalizar dashboard
        </Link>
      </div>
      {layoutError && <p role="alert">{layoutError}</p>}
      <LayoutSortable
        order={order.filter((id) => Boolean(panels[id]))}
        onChange={(next) => {
          try {
            const visible = new Set(next)
            let index = 0
            reorderWidgets(
              order.map((id) => (visible.has(id) ? next[index++] : id)),
            )
            setLayoutError("")
          } catch {
            setLayoutError("Não foi possível salvar o layout.")
          }
        }}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {order.map((id) => {
            const content = panels[id]
            return content ? (
              <LayoutItem
                key={id}
                id={id}
                enabled={editing}
                label={widgetDefinitions.find((w) => w.id === id)?.label ?? id}
                className={
                  sizes[id] === "half" ? "min-w-0" : "min-w-0 sm:col-span-2"
                }
              >
                {id === "dimensions" || id === "daily" || id === "recent" ? (
                  content
                ) : (
                  <div
                    className={homeAmbientClass}
                    style={homeAmbientStyle(id)}
                  >
                    {content}
                  </div>
                )}
              </LayoutItem>
            ) : null
          })}
        </div>
      </LayoutSortable>
    </div>
  )
}
