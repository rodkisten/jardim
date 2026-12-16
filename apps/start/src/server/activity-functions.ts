import { createServerFn } from "@tanstack/react-start"
import { getRequest, setResponseHeader } from "@tanstack/react-start/server"
import { createPrivateTransport, type Backend } from "./private-transport"
import { activityInput, readActivityPage } from "./activity-source"

export const getActivityPage = createServerFn({ method: "GET" })
  .validator((value: unknown) => activityInput.parse(value))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store")
    const { env } = await import("cloudflare:workers")
    const backend = (env as unknown as { JARDIM_BACKEND?: Backend }).JARDIM_BACKEND
    const request = getRequest()
    return readActivityPage(data, createPrivateTransport(backend, request, ["/v2/activity"]), request.signal)
  })
