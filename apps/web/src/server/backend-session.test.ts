import { describe, expect, it, vi } from "vitest"
import { inspectBackendSession } from "./backend-session"

const anonymous = new Request("https://preview.example")
const signed = new Request("https://preview.example", {
  headers: { cookie: "__Host-jardim=" + "a".repeat(64) },
})

describe("backend session negotiation", () => {
  it("does not contact an unconfigured backend", async () => {
    expect(await inspectBackendSession(undefined, signed)).toEqual({ available: false, session: "unconfigured" })
  })
  it("does not contact the backend without a session cookie", async () => {
    const fetch = vi.fn(async () => Response.json({}))
    expect(await inspectBackendSession({ fetch }, anonymous)).toEqual({ available: true, session: "anonymous" })
    expect(fetch).not.toHaveBeenCalled()
  })
  it("requires backend acceptance rather than trusting cookie presence", async () => {
    for (const [status, session] of [[200, "authenticated"], [401, "anonymous"], [403, "anonymous"], [503, "unavailable"]] as const) {
      const fetch = vi.fn(async (_request: Request) => Response.json({ authenticated: status === 200 }, { status }))
      expect(await inspectBackendSession({ fetch }, signed)).toEqual({ available: true, session })
      expect(new URL(fetch.mock.calls[0]![0].url).pathname).toBe("/v2/auth/session")
    }
  })
  it("rejects successful responses without an explicit authenticated contract", async () => {
    for (const response of [Response.json({}), Response.json({ authenticated: false }), new Response("<html>login</html>")]) {
      expect(await inspectBackendSession({ fetch: async () => response }, signed)).toEqual({ available: true, session: "unavailable" })
    }
  })
  it("does not disclose transport errors", async () => {
    expect(await inspectBackendSession({ fetch: async () => { throw new Error("internal") } }, signed)).toEqual({ available: true, session: "unavailable" })
  })
})
