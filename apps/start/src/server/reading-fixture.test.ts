import { describe, expect, it } from "vitest"
import { createReadingTransport } from "./reading-transport"
import {
  fetchReadingUnits,
  fetchReadingStats,
} from "../../../web/src/features/faith/components/scriptorium-source"
import { readingModel } from "../../../web/src/features/faith/components/scriptorium-reading-model"

describe("isolated reading contract", () => {
  const cookie = "__Host-jardim=" + "a".repeat(64)
  const units = Array.from({ length: 101 }, (_, ordinal) => ({
    id: ordinal + 1,
    ordinal,
    reference: String(ordinal + 1),
    body: "Texto sintético 🌻",
  }))
  const backend = {
    async fetch(request: Request) {
      if (request.headers.get("cookie") !== cookie)
        return new Response(null, { status: 401 })
      const url = new URL(request.url)
      if (url.searchParams.get("edition") !== "fixture")
        return new Response(null, { status: 404 })
      if (url.pathname.endsWith("/stats"))
        return Response.json({ total: 101, lastOrdinal: 100 })
      const after = Number(url.searchParams.get("after"))
      return Response.json({
        items: units.filter((unit) => unit.ordinal > after).slice(0, 100),
      })
    },
  }
  const transport = createReadingTransport(
    backend,
    new Request("https://preview.example", { headers: { cookie } }),
  )
  it("preserves first ordinal and paginates without gaps", async () => {
    const first = await fetchReadingUnits("fixture", -1, undefined, transport)
    const second = await fetchReadingUnits(
      "fixture",
      first.at(-1)!.ordinal,
      undefined,
      transport,
    )
    expect([...first, ...second]).toEqual(units)
    expect(await fetchReadingStats("fixture", undefined, transport)).toEqual({
      total: 101,
      lastOrdinal: 100,
    })
    expect(readingModel(first[0]!).ordinal).toBe(0)
  })
  it("rejects missing sessions", async () => {
    const anonymous = createReadingTransport(
      backend,
      new Request("https://preview.example"),
    )
    await expect(
      fetchReadingUnits("fixture", -1, undefined, anonymous),
    ).rejects.toThrow()
  })
})
