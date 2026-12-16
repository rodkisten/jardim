import { useQuery } from "@tanstack/react-query"
import { getReadingCapability } from "./server/reading-functions"

export function useBackendCapability() {
  return useQuery({
    queryKey: ["rsc", "reading-capability"],
    queryFn: () => getReadingCapability(),
    staleTime: 60_000,
    retry: false,
    enabled: typeof window !== "undefined",
  })
}
