import { useQuery } from "@tanstack/react-query"
import type { ReactNode } from "react"
import { TimelineActivityContext, browserActivitySource, type TimelineActivitySource } from "../../web/src/features/timeline/hooks/activity-source-context"
import { getReadingCapability } from "./server/reading-functions"
import { getActivityPage } from "./server/activity-functions"

const serverSource: TimelineActivitySource = {
  key: "service",
  enabled: true,
  page: (source, cursor, signal) => getActivityPage({ data: { source, cursor }, signal }),
}
const pendingSource = { ...browserActivitySource, enabled: false }
export function ActivitySourceProvider({ children }: { children: ReactNode }) {
  const capability = useQuery({
    queryKey: ["rsc", "reading-capability"],
    queryFn: () => getReadingCapability(),
    staleTime: 60_000,
    retry: false,
    enabled: typeof window !== "undefined",
  })
  const source = capability.isPending ? pendingSource : capability.data?.available ? serverSource : browserActivitySource
  return <TimelineActivityContext.Provider value={source}>{children}</TimelineActivityContext.Provider>
}
