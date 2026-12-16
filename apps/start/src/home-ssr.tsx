import { lazy } from "react"
import { createClientOnlyFn, createServerFn } from "@tanstack/react-start"
import { renderServerComponent } from "@tanstack/react-start/rsc"
import { useQuery } from "@tanstack/react-query"
import { BrowserIsland } from "../../web/src/app/BrowserIsland"
import { HomeHeroSurface } from "../../web/src/features/home/components/HomeHeroSurface"
import { HomeWeek, homeWeek } from "../../web/src/features/home/components/HomeWeek"
import { homeAmbientClass, homeAmbientStyle } from "../../web/src/features/home/components/home-ambient"
import { Link } from "@tanstack/react-router"
import { HomeDimensions, dimensions, DimensionContent } from "../../web/src/features/home/components/HomeDimensions"
const Home = lazy(createClientOnlyFn(() => import("../../web/src/features/home/pages/Home").then(m => ({ default: m.Home }))));

const getHomeHeading = createServerFn({ method: "GET" }).handler(async () => {
  const Heading = await renderServerComponent(<HomeHeroSurface now={new Date()} headingOnly />)
  const Cards = await Promise.all(dimensions.map(async ({ to }) => [to, await renderServerComponent(<DimensionContent to={to} />)] as const))
  return { Heading, Cards: Object.fromEntries(Cards) }
})

function HomeClient() {
  const query = useQuery({
    queryKey: ["rsc", "home-heading"],
    queryFn: () => getHomeHeading(),
    staleTime: 60_000,
    retry: false,
  })
  return <Home heading={query.data?.Heading} dimensionCards={query.data?.Cards} />
}

function HomeEditorial() {
  const now = new Date()
  const days = homeWeek(now)
  return <div className="space-y-4">
    <HomeHeroSurface now={now} />
    <div className={homeAmbientClass} style={homeAmbientStyle("calendar")}>
      <HomeWeek days={days} selected={days[6].key} action={<Link to="/timeline" className="text-xs text-muted-foreground">Calendário completo</Link>} />
    </div>
    <HomeDimensions enabled={() => true} link={(to, children, tone) =>
      <Link key={to} to={to} className={homeAmbientClass + " flex min-w-0 flex-col gap-3 p-4"} style={homeAmbientStyle(tone)}>{children}</Link>} />
  </div>
}
export function HomeSsr() {
  return <BrowserIsland fallback={<HomeEditorial />}><HomeClient /></BrowserIsland>
}
