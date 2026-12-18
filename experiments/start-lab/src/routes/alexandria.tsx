import { createFileRoute, Link } from "@tanstack/react-router"
import { createServerFn } from "@tanstack/react-start"
import { renderServerComponent } from "@tanstack/react-start/rsc"
import { GardenReading } from "../garden-reading"
import { LabShell } from "../lab-shell"
import { readings } from "../reading-library"
const loadReading = createServerFn({ method: "GET" }).handler(async () => ({
  Reading: await renderServerComponent(<GardenReading />),
}))
export const Route = createFileRoute("/alexandria")({
  loader: () => loadReading(),
  component: Page,
  pendingComponent: () => (
    <LabShell>
      <div className="h-48 animate-pulse rounded-3xl bg-muted" />
    </LabShell>
  ),
})
function Page() {
  const { Reading } = Route.useLoaderData()
  return (
    <LabShell>
      <div className="space-y-2">
        <p className="text-xs uppercase tracking-widest text-muted-foreground">
          Biblioteca experimental
        </p>
        <h1 className="font-serif text-4xl">Alexandria</h1>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {readings.map((r) => (
          <Link
            key={r.id}
            to="/reading/$id"
            params={{ id: r.id }}
            className="rounded-3xl border border-border bg-card p-5 transition-colors hover:bg-muted"
          >
            <p className="text-xs text-muted-foreground">{r.category}</p>
            <h2 className="mt-2 font-serif text-2xl">{r.title}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {r.description}
            </p>
          </Link>
        ))}
      </div>
      {Reading}
    </LabShell>
  )
}
