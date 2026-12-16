import { lazy } from "react"
import { BrowserIsland } from "../../web/src/app/BrowserIsland"
import { HomeHeroSurface } from "../../web/src/features/home/components/HomeHeroSurface"
const Home = lazy(() => import("../../web/src/features/home/pages/Home").then(m => ({ default: m.Home })))

export function HomeSsr() {
  return <BrowserIsland fallback={<div aria-busy="true" className="space-y-4"><HomeHeroSurface now={new Date()} /><div className="h-48 rounded-2xl bg-muted motion-safe:animate-pulse" /></div>}><Home /></BrowserIsland>
}
