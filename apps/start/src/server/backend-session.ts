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
  const read = createPrivateTransport(backend, request, ["/v2/auth/session"])
  try {
    const response = await read("/v2/auth/session", { signal: request.signal })
    if (response.ok) {
      const payload: unknown = await response.json()
      return {
        available: true,
        session: typeof payload === "object" && payload !== null &&
          "authenticated" in payload && payload.authenticated === true
          ? "authenticated" : "unavailable",
      }
    }
    await response.body?.cancel()
    return {
      available: true,
      session: response.status === 401 || response.status === 403 ? "anonymous" : "unavailable",
    }
  } catch {
    return { available: true, session: "unavailable" }
  }
}
