import { describe, expect, it } from "vitest"
import { readingModel } from "./scriptorium-reading-model"
describe("reading model", () => {
  it("preserves source text and UTF-16 offsets", () => {
    const body = "Capítulo I\r\n\r\nTexto 🌻 com acentos.\n\n[1] Nota."
    const model = readingModel({
      id: 1,
      ordinal: 1,
      reference: "CAPÍTULO · I",
      body,
    })
    expect(model.blocks.map((block) => block.text).join("")).toBe(body)
    for (const block of model.blocks)
      expect(block.text).toBe(body.slice(block.start, block.end))
  })
})
