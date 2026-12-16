import { describe, expect, it, vi } from "vitest"
import { fetchReadingUnits, fetchReadingStats } from "./scriptorium-source"
import { editorialBlocks } from "./scriptorium-editorial"

describe("Scriptorium shared transport", () => {
  it("preserves source text and sends encoded edition and cursor", async () => {
    const body = "Introdução\r\n\r\nA fé 🌻 e a razão.\n\n[1] Nota."
    const unit = { id: 1, ordinal: 3, reference: "Capítulo I", body }
    const request = vi.fn(async (_path: string, _init: RequestInit) =>
      Response.json({ items: [unit] }),
    )
    const signal = new AbortController().signal
    expect(await fetchReadingUnits("a/b & c", 2, signal, request)).toEqual([
      unit,
    ])
    expect(request).toHaveBeenCalledWith(
      "/faith/scriptorium/units?edition=a%2Fb+%26+c&after=2",
      { signal, credentials: "same-origin" },
    )
    expect(
      editorialBlocks(body)
        .map((block) => body.slice(block.start, block.end))
        .join(""),
    ).toBe(body)
  })
  it("rejects unauthorized responses instead of returning empty content", async () => {
    const request = async () => new Response(null, { status: 401 })
    await expect(fetchReadingUnits("a", 0, undefined, request)).rejects.toThrow(
      "Leitura indisponível",
    )
    await expect(fetchReadingStats("a", undefined, request)).rejects.toThrow(
      "Progresso indisponível",
    )
  })
  it("reads edition statistics through the same transport", async () => {
    const stats = { total: 100, lastOrdinal: 120 }
    const request = vi.fn(async (_path: string, _init: RequestInit) =>
      Response.json(stats),
    )
    expect(await fetchReadingStats("a", undefined, request)).toEqual(stats)
    expect(request).toHaveBeenCalledWith("/faith/scriptorium/stats?edition=a", {
      signal: undefined,
      credentials: "same-origin",
    })
  })
})
