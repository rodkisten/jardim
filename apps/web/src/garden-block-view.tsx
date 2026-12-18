import { parseGardenBlock } from "../../../apps/web/src/features/garden-ui/schema"
import {
  Card,
  CardContent,
  CardHeader,
} from "../../../packages/girassol/src/react/card"
import { GardenCounter } from "./garden-counter"
import type { ReactNode } from "react"
const format = (n: number) =>
  n.toLocaleString("pt-BR", { maximumFractionDigits: 3 })
function Frame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="rounded-2xl bg-background/40">
      <CardHeader>
        <h3 className="text-sm font-sans font-medium text-muted-foreground">
          {title}
        </h3>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}
export function GardenBlockView({ source }: { source: string }) {
  const result = parseGardenBlock(source)
  if (!result.ok)
    return (
      <div
        data-garden-part="garden"
        role="status"
        className="rounded-xl border border-border p-4 text-sm"
      >
        {result.message}
      </div>
    )
  const b = result.block
  let content: ReactNode
  switch (b.type) {
    case "metric":
      content = (
        <Frame title={b.title}>
          <div className="text-3xl font-semibold tabular-nums">
            {b.value !== undefined ? format(b.value) : format(b.after!)}{" "}
            <span className="text-sm text-muted-foreground">{b.unit}</span>
          </div>
          {b.before !== undefined && b.after !== undefined && (
            <p className="text-xs text-muted-foreground">
              Antes: {format(b.before)}
            </p>
          )}
        </Frame>
      )
      break
    case "progress":
      content = (
        <Frame title={b.title}>
          <div className="mb-3 flex justify-between text-sm">
            <span>
              {format(b.value)} / {format(b.max)}
            </span>
            <span>{format((b.value / b.max) * 100)}%</span>
          </div>
          <div
            role="progressbar"
            aria-label={b.title}
            aria-valuemin={0}
            aria-valuemax={b.max}
            aria-valuenow={b.value}
            className="h-2 overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: (b.value / b.max) * 100 + "%" }}
            />
          </div>
        </Frame>
      )
      break
    case "callout":
      content = (
        <Frame title={b.title}>
          <p className="text-sm leading-relaxed">{b.content}</p>
          <span className="mt-3 inline-block rounded-full bg-muted px-2 py-1 text-xs">
            {b.variant}
          </span>
        </Frame>
      )
      break
    case "reflection":
      content = (
        <Frame title={b.title}>
          <p className="whitespace-pre-wrap font-serif leading-relaxed">
            {b.content}
          </p>
        </Frame>
      )
      break
    case "timeline":
      content = (
        <Frame title="Timeline">
          <ol className="space-y-4 border-l border-border pl-4">
            {b.items.map((item, i) => (
              <li key={i} className="relative">
                <span className="absolute -left-[21px] top-1.5 size-2 rounded-full bg-primary" />
                <p className="text-xs text-muted-foreground">{item.date}</p>
                <p className="text-sm font-medium">{item.title}</p>
                {item.description && (
                  <p className="text-sm text-muted-foreground">
                    {item.description}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </Frame>
      )
      break
    case "counter":
      content = (
        <Frame title={b.title}>
          <GardenCounter initial={b.initial} min={b.min} max={b.max} />
        </Frame>
      )
      break
    default:
      content = (
        <Frame title={b.type}>
          <p className="text-sm text-muted-foreground">
            Componente válido, aguardando integração RSC.
          </p>
        </Frame>
      )
  }
  return (
    <div data-garden-part="garden" data-garden-type={b.type}>
      {content}
    </div>
  )
}
