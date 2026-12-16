import { createFileRoute, Link, notFound } from "@tanstack/react-router"
import { createServerFn } from "@tanstack/react-start"
import { renderServerComponent } from "@tanstack/react-start/rsc"
import { computeGardenParts } from "../../../../apps/web/src/utils/markdown-core"
import { readings } from "../reading-library"
import { ReaderControls } from "../reader-controls"
import { LabShell } from "../lab-shell"
const load = createServerFn({ method: "GET" })
  .validator((id: string) => id)
  .handler(async ({ data }) => {
    const reading = readings.find((r) => r.id === data)
    if (!reading) throw notFound()
    const index = readings.indexOf(reading)
    const Content = await renderServerComponent(
      <article className="space-y-5 [&_h2]:text-[1.5em] [&_p]:my-5 [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-4 [&_blockquote]:italic">
        {computeGardenParts(reading.markdown).map((p, i) =>
          p.type === "html" ? (
            <div key={i} dangerouslySetInnerHTML={{ __html: p.html }} />
          ) : null,
        )}
      </article>,
    )
    return {
      Content,
      title: reading.title,
      category: reading.category,
      previous: readings[index - 1]?.id,
      next: readings[index + 1]?.id,
    }
  })
export const Route = createFileRoute("/reading/$id")({
  loader: ({ params }) => load({ data: params.id }),
  component: Page,
})
function Page() {
  const r = Route.useLoaderData()
  return (
    <LabShell>
      <Link to="/alexandria" className="text-sm text-muted-foreground">
        ← Biblioteca
      </Link>
      <p className="text-xs uppercase tracking-widest text-muted-foreground">
        {r.category}
      </p>
      <ReaderControls>{r.Content}</ReaderControls>
      <nav
        aria-label="Leituras"
        className="flex justify-between gap-4 border-t border-border pt-4"
      >
        {r.previous ? (
          <Link to="/reading/$id" params={{ id: r.previous }}>
            ← Anterior
          </Link>
        ) : (
          <span />
        )}
        {r.next && (
          <Link to="/reading/$id" params={{ id: r.next }}>
            Próxima →
          </Link>
        )}
      </nav>
    </LabShell>
  )
}
