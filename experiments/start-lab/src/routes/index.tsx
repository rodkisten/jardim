import { createFileRoute } from "@tanstack/react-router"
import { createServerFn } from "@tanstack/react-start"
import { renderServerComponent } from "@tanstack/react-start/rsc"
import { GardenReading } from "../garden-reading"
import { Counter } from "../counter"
import { HomeHeroSurface } from "../../../../apps/web/src/features/home/components/HomeHeroSurface"
import { LabShell } from "../lab-shell"
const getReading = createServerFn({ method: "GET" }).handler(async () => {
  const Reading = await renderServerComponent(
    <>
      <HomeHeroSurface now={new Date()} />
      <GardenReading />
    </>,
  )
  return { Reading }
})
export const Route = createFileRoute("/")({
  loader: () => getReading(),
  component: Home,
})
function Home() {
  const { Reading } = Route.useLoaderData()
  return (
    <LabShell>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <section className="min-w-0 space-y-4">{Reading}</section>
        <aside className="min-w-0">
          <Counter />
        </aside>
      </div>
    </LabShell>
  )
}
