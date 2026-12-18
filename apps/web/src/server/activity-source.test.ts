import { describe, it, expect, vi } from "vitest"
import { activityInput, readActivityPage } from "./activity-source"
describe("activity server source", () => {
  it("preserves the opaque cursor and source", async () => {
    const cursor = JSON.stringify({ observedAt: "2026-12-01T00:00:00Z", id: "fixture" })
    const read = vi.fn(async (path: string) => {
      const url = new URL(path, "https://jardim.internal")
      expect(url.pathname).toBe("/v2/activity")
      expect(url.searchParams.get("before")).toBe(cursor)
      expect(url.searchParams.get("source")).toBe("youtube_history")
      return Response.json({ items: [], nextCursor: null })
    })
    expect(await readActivityPage(activityInput.parse({ source: "youtube_history", cursor }), read)).toEqual({ items: [], nextCursor: null })
  })
  it("rejects unknown sources and unauthorized responses", async () => {
    expect(activityInput.safeParse({ source: "other" }).success).toBe(false)
    await expect(readActivityPage({ source: "google_my_activity", cursor: "" }, async () => new Response(null, { status: 401 }))).rejects.toThrow("401")
  })
})
