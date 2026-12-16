import { describe, it, expect, vi } from "vitest"
import { createPrivateTransport } from "./private-transport"
describe("private service boundary", () => {
  const request = new Request("https://preview.example", { headers: { cookie: "__Host-jardim=" + "a".repeat(64) } })
  it("rejects writes and non-allowlisted destinations", async () => {
    const fetch = vi.fn(async () => Response.json({}))
    const read = createPrivateTransport({ fetch }, request, ["/allowed"])
    for (const [path, init] of [["/allowed", { method: "POST" }], ["/other", {}], ["https://other.example/allowed", {}], ["https://user@jardim.internal/allowed", {}]] as const) {
      const response = await read(path, init)
      expect(response.status).toBe(403)
      expect(response.headers.get("cache-control")).toBe("private, no-store")
    }
    expect(fetch).not.toHaveBeenCalled()
  })
  it("never exposes redirect or upstream cookie headers", async () => {
    const read = createPrivateTransport({ fetch: async () => new Response(null, { status: 302, headers: { location: "/login", "set-cookie": "test=value" } }) }, request, ["/allowed"])
    const response = await read("/allowed", {})
    expect(response.status).toBe(401)
    expect(response.headers.get("location")).toBeNull()
    expect(response.headers.get("set-cookie")).toBeNull()
  })
})
