import { describe, it, expect, vi } from "vitest"
import { createReadingTransport } from "./reading-transport"

describe("private reading transport", () => {
  const cookie = "__Host-jardim=" + "a".repeat(64)
  const incoming = new Request("https://preview.example/", {
    headers: {
      cookie: cookie + "; unrelated=secret",
      authorization: "do-not-forward",
    },
  })
  it("fails closed without binding", async () => {
    expect(
      (
        await createReadingTransport(undefined, incoming)(
          "/faith/scriptorium/units",
          {},
        )
      ).status,
    ).toBe(503)
  })
  it("rejects arbitrary destinations", async () => {
    const fetch = vi.fn(async () => new Response("ok"))
    expect(
      (
        await createReadingTransport({ fetch }, incoming)(
          "https://other.example/faith/scriptorium/units",
          {},
        )
      ).status,
    ).toBe(403)
    expect(fetch).not.toHaveBeenCalled()
  })
  it("rejects unrelated cookies", async () => {
    const fetch = vi.fn(async () => new Response("ok"))
    const request = new Request("https://preview.example/", {
      headers: { cookie: "other=test" },
    })
    expect(
      (
        await createReadingTransport({ fetch }, request)(
          "/faith/scriptorium/stats",
          {},
        )
      ).status,
    ).toBe(401)
    expect(fetch).not.toHaveBeenCalled()
  })
  it("forwards only Jardim session credentials", async () => {
    const fetch = vi.fn(async (request: Request) => {
      expect(request.headers.get("cookie")).toBe(cookie)
      expect(request.headers.get("authorization")).toBeNull()
      return Response.json({ items: [] })
    })
    const result = await createReadingTransport({ fetch }, incoming)(
      "/faith/scriptorium/units?edition=a&after=-1",
      {},
    )
    expect(result.headers.get("cache-control")).toBe("private, no-store")
    expect(await result.json()).toEqual({ items: [] })
  })
})
