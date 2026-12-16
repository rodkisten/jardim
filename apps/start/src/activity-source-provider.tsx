import { useBackendCapability } from "./backend-capability"
import type { ReactNode } from "react"
import { TimelineActivityContext, browserActivitySource, type TimelineActivitySource } from "../../web/src/features/timeline/hooks/activity-source-context"
import { getActivityPage } from "./server/activity-functions"

const serverSource: TimelineActivitySource = {
  key: "service",
  enabled: true,
  page: (source, cursor, signal) => getActivityPage({ data: { source, cursor }, signal }),
}
const pendingSource = { ...browserActivitySource, key: "pending", enabled: false }
const lockedSource = { ...serverSource, key: "locked", enabled: false }
export function ActivitySourceProvider({ children }: { children: ReactNode }) {
  const capability = useBackendCapability()
  const source = capability.isPending ? pendingSource : capability.data?.available ? (capability.data.session === "authenticated" ? serverSource : lockedSource) : browserActivitySource
  return <TimelineActivityContext.Provider value={source}>{children}</TimelineActivityContext.Provider>
}
