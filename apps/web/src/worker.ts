import start from "@tanstack/react-start/server-entry"
import { env } from "cloudflare:workers"
import { gatewayRequest } from "./server/api-gateway"
import type { Backend } from "./server/private-transport"

export default {
  async fetch(request: Request): Promise<Response> {
    const backend = (env as unknown as { JARDIM_BACKEND?: Backend }).JARDIM_BACKEND
    const response = await gatewayRequest(request, backend)
    return response ?? start.fetch(request)
  },
}
