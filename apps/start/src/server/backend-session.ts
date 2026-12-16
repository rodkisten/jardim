import { createPrivateTransport, type Backend } from "./private-transport"

export type BackendCapability = {
  available: boolean
  session: "unconfigured" | "anonymous" | "authenticated" | "unavailable"
}

export async function inspectBackendSession(
  backend: Backend | undefined,
  request: Request,
): Promise<BackendCapability> {
  if (!backend) return { available: false, session: "unconfigured" }
  const read = createPrivateTransport(backend, request, ["/v2/activity"])
  try {
    const response = await read("/v2/activity?limit=1&source=google_my_activity", { signal: request.signal })
    await response.body?.cancel()
    return {
      available: true,
      session: response.ok ? "authenticated" : response.status === 401 || response.status === 403 ? "anonymous" : "unavailable",
    }
  } catch {
    return { available: true, session: "unavailable" }
  }
}
