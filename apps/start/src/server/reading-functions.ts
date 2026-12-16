import { createServerFn } from "@tanstack/react-start"
import { getRequest, setResponseHeader } from "@tanstack/react-start/server"
import { renderServerComponent } from "@tanstack/react-start/rsc"
import { createElement } from "react"
import { z } from "zod"
import {
  fetchReadingUnits,
  fetchReadingStats,
} from "../../../web/src/features/faith/components/scriptorium-source"
import { createReadingTransport } from "./reading-transport"
import { ReadingSurface } from "./reading-surface"

const input = z.object({
  edition: z.string().min(1).max(128),
  after: z.number().int().min(-1).max(Number.MAX_SAFE_INTEGER),
})

async function readingRequest() {
  setResponseHeader("Cache-Control", "private, no-store")
  const { env } = await import("cloudflare:workers")
  const backend = (
    env as unknown as {
      JARDIM_BACKEND?: { fetch(request: Request): Promise<Response> }
    }
  ).JARDIM_BACKEND
  const request = getRequest()
  return {
    signal: request.signal,
    transport: createReadingTransport(backend, request),
    available: Boolean(backend),
  }
}

async function loadUnits(data: z.infer<typeof input>) {
  const { signal, transport } = await readingRequest()
  return fetchReadingUnits(data.edition, data.after, signal, transport)
}

export const getReadingUnits = createServerFn({ method: "GET" })
  .validator((value: unknown) => input.parse(value))
  .handler(async ({ data }) => loadUnits(data))

export const getReadingSurface = createServerFn({ method: "GET" })
  .validator((value: unknown) => input.parse(value))
  .handler(async ({ data }) => {
    const units = await loadUnits(data)
    return {
      Content: await renderServerComponent(
        createElement(ReadingSurface, { units }),
      ),
      nextCursor: units.length === 100 ? (units.at(-1)?.ordinal ?? null) : null,
    }
  })

export const getReadingStats = createServerFn({ method: "GET" })
  .validator((value: unknown) =>
    z.object({ edition: z.string().min(1).max(128) }).parse(value),
  )
  .handler(async ({ data }) => {
    const { signal, transport } = await readingRequest()
    return fetchReadingStats(data.edition, signal, transport)
  })

export const getReadingCapability = createServerFn({ method: "GET" }).handler(
  async () => {
    const { available } = await readingRequest()
    return { available }
  },
)
