import { studioDb, type StudioRecording } from "./studio-store"
import {
  uploadDraftAttachments,
  restoreDraftAttachments,
} from "../../utils/composer-cloud-media"
type CatalogItem = Pick<
  StudioRecording,
  "id" | "title" | "name" | "createdAt" | "location" | "diagnostics"
> & { mediaId: string; rawId?: string }
const endpoint = "/v2/studio/recordings"
let pending: Promise<void> | undefined
const online = () => navigator.onLine
async function request(method: string, body?: CatalogItem) {
  const response = await fetch(endpoint, {
    method,
    credentials: "same-origin",
    cache: "no-store",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(30000),
  })
  if (
    !response.ok ||
    !response.headers.get("content-type")?.includes("application/json")
  )
    throw new Error("Studio catalog unavailable: " + response.status)
  return response
}
async function uploadRow(row: StudioRecording) {
  let mediaId = row.mediaId,
    rawId = row.rawId
  if (!mediaId) {
    const [manifest] = await uploadDraftAttachments([row], online)
    mediaId = manifest.mediaId
  }
  if (row.raw && !rawId) {
    const [manifest] = await uploadDraftAttachments(
      [
        {
          id: row.id,
          blob: row.raw,
          name: "raw-" + row.name,
          lastModified: row.lastModified,
        },
      ],
      online,
    )
    rawId = manifest.mediaId
  }
  const item: CatalogItem = {
    id: row.id,
    mediaId,
    rawId,
    title: row.title,
    name: row.name,
    createdAt: row.createdAt,
    location: row.location,
    diagnostics: row.diagnostics,
  }
  await request("PUT", item)
  await studioDb.recordings.update(row.id, {
    mediaId,
    rawId,
    catalogSynced: true,
  })
}
function isItem(value: unknown): value is CatalogItem {
  if (!value || typeof value !== "object") return false
  const v = value as Record<string, unknown>
  const uuid = (x: unknown) =>
    typeof x === "string" &&
    /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(x)
  return (
    uuid(v.id) &&
    uuid(v.mediaId) &&
    (v.rawId === undefined || uuid(v.rawId)) &&
    typeof v.title === "string" &&
    typeof v.name === "string" &&
    typeof v.createdAt === "number" &&
    Number.isFinite(v.createdAt)
  )
}
async function restoreRow(item: CatalogItem) {
  if (await studioDb.recordings.get(item.id)) return
  const [attachment] = await restoreDraftAttachments([
    {
      id: item.id,
      name: item.name,
      lastModified: item.createdAt,
      mediaId: item.mediaId,
    },
  ])
  const raw = item.rawId
    ? (
        await restoreDraftAttachments([
          {
            id: item.id,
            name: "raw-" + item.name,
            lastModified: item.createdAt,
            mediaId: item.rawId,
          },
        ])
      )[0].blob
    : undefined
  await studioDb.transaction("rw", studioDb.recordings, async () => {
    if (!(await studioDb.recordings.get(item.id)))
      await studioDb.recordings.add({
        ...attachment,
        ...item,
        raw,
        catalogSynced: true,
      })
  })
}
export function syncStudioAudio(): Promise<void> {
  if (pending) return pending
  pending = (async () => {
    if (!online()) return
    const response = await request("GET")
    const payload: unknown = await response.json()
    if (
      !payload ||
      typeof payload !== "object" ||
      !Array.isArray((payload as { items?: unknown }).items)
    )
      throw new Error("Invalid Studio catalog")
    const items = (payload as { items: unknown[] }).items.filter(isItem)
    let failures = 0
    for (const row of await studioDb.recordings.toArray()) {
      if (!online()) break
      if (row.catalogSynced) continue
      try {
        await uploadRow(row)
      } catch {
        failures++
      }
    }
    for (const item of items) {
      if (!online()) break
      try {
        await restoreRow(item)
      } catch {
        failures++
      }
    }
    if (failures) throw new Error("Studio sync incomplete: " + failures)
  })().finally(() => {
    pending = undefined
  })
  return pending
}
