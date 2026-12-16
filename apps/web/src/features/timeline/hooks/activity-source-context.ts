import { createContext } from "react"
import { fetchActivityArchive } from "../../activity/lib/api"
import type { ActivityPageData, Source } from "../../activity/lib/types"
import { isPreview } from "../../../utils/preview"

export type TimelineActivitySource = {
  key: string
  enabled: boolean
  page: (source: Source, cursor: string, signal?: AbortSignal) => Promise<ActivityPageData>
}
export const browserActivitySource: TimelineActivitySource = {
  key: "browser",
  enabled: !isPreview,
  page: (source, cursor) => fetchActivityArchive({ source }, cursor),
}
export const TimelineActivityContext = createContext(browserActivitySource)
