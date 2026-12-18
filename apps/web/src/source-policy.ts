import type { BackendCapability } from "./server/backend-session"

export type SourceMode = "pending" | "browser" | "service" | "locked"

export function selectSourceMode(state: {
  isPending: boolean
  isError: boolean
  data?: BackendCapability
}): SourceMode {
  if (state.isError) return "locked"
  if (state.isPending) return "pending"
  if (!state.data) return "locked"
  if (!state.data.available && state.data.session === "unconfigured") return "browser"
  if (state.data.available && state.data.session === "authenticated") return "service"
  return "locked"
}
