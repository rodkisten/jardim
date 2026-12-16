import { describe, expect, it, vi } from "vitest"
import { gatewayRequest } from "./server/api-gateway"
const base = "https://preview.example"
describe("original API gateway", () => {
  it("serves a same-origin login form without caching", async () => {
    const response = await gatewayRequest(new Request(base + "/auth/login"))
    expect(response?.status).toBe(200)
    expect(response?.headers.get("cache-control")).toBe("private, no-store")
    expect(await response?.text()).toContain('action="/auth/login"')
  })
  it("leaves frontend routes to Start", async () => {
    expect(await gatewayRequest(new Request(base + "/faith"))).toBeUndefined()
  })
  it("forwards only the Jardim session and disables caching", async () => {
    const fetch = vi.fn(async (request: Request) => {
      expect(request.headers.get("cookie")).toBe("__Host-jardim=" + "a".repeat(64))
      expect(request.headers.get("authorization")).toBeNull()
      return Response.json({ ok: true })
    })
    const response = await gatewayRequest(new Request(base + "/v2/activity", { headers: { cookie: "other=x; __Host-jardim=" + "a".repeat(64), authorization: "Bearer test" } }), { fetch })
    expect(response?.headers.get("cache-control")).toBe("private, no-store")
    expect(fetch).toHaveBeenCalledOnce()
  })
  it("blocks production writes and cross-origin login", async () => {
    const fetch = vi.fn(async () => Response.json({}))
    expect((await gatewayRequest(new Request(base + "/v2/preferences", { method: "PUT" }), { fetch }))?.status).toBe(405)
    expect((await gatewayRequest(new Request(base + "/auth/login", { method: "POST", headers: { origin: "https://other.example" } }), { fetch }))?.status).toBe(403)
    expect(fetch).not.toHaveBeenCalled()
  })
})
