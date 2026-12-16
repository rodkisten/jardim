import { z } from "zod"
import type { ActivityPageData } from "../../../web/src/features/activity/lib/types"

export const activityInput = z.object({
  source: z.enum(["google_my_activity", "youtube_history", "imdb", "netflix"]),
  cursor: z.string().max(256).default(""),
})

export async function readActivityPage(
  input: z.infer<typeof activityInput>,
  read: (path: string, init: RequestInit) => Promise<Response>,
  signal?: AbortSignal,
): Promise<ActivityPageData> {
  const search = new URLSearchParams({ limit: "50", source: input.source })
  if (input.cursor) search.set("before", input.cursor)
  const response = await read("/v2/activity?" + search.toString(), { signal })
  if (!response.ok) throw new Error("Activity unavailable (HTTP " + response.status + ")")
  const page = await response.json() as ActivityPageData
  if (!Array.isArray(page.items) || !(page.nextCursor === null || typeof page.nextCursor === "string")) throw new Error("Invalid activity page")
  return page
}
