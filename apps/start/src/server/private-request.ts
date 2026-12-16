import { getRequest, setResponseHeader } from "@tanstack/react-start/server"
import type { Backend } from "./private-transport"

export async function privateRequest() {
  setResponseHeader("Cache-Control", "private, no-store")
  const { env } = await import("cloudflare:workers")
  const backend = (env as unknown as { JARDIM_BACKEND?: Backend }).JARDIM_BACKEND
  return { backend, request: getRequest() }
}
