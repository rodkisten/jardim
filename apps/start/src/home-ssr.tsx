import { lazy } from "react"
import { createServerFn } from "@tanstack/react-start"
import { renderServerComponent } from "@tanstack/react-start/rsc"
import { useQuery } from "@tanstack/react-query"
import { BrowserIsland } from "../../web/src/app/BrowserIsland"
import { HomeHeroSurface } from "../../web/src/features/home/components/HomeHeroSurface"
const Home = lazy(() => import("../../web/src/features/home/pages/Home").then(m => ({ default: m.Home })))

const getHomeHeading = createServerFn({ method: "GET" }).handler(async () => {
  const Heading = await renderServerComponent(<HomeHeroSurface now={new Date()} headingOnly />)
  return { Heading }
})

function HomeClient() {
  const query = useQuery({
    queryKey: ["rsc", "home-heading"],
    queryFn: () => getHomeHeading(),
    staleTime: 60_000,
    retry: false,
  })
  return <Home heading={query.data?.Heading} />
}

export function HomeSsr() {
  return <BrowserIsland fallback={<div aria-busy="true" className="space-y-4"><HomeHeroSurface now={new Date()} /><div className="h-48 rounded-2xl bg-muted motion-safe:animate-pulse" /></div>}><HomeClient /></BrowserIsland>
}
