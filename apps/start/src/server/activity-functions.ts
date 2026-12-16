import { createServerFn } from "@tanstack/react-start"
import { privateRequest } from "./private-request"
import { createPrivateTransport } from "./private-transport"
import { activityInput, readActivityPage } from "./activity-source"

export const getActivityPage = createServerFn({ method: "GET" })
  .validator((value: unknown) => activityInput.parse(value))
  .handler(async ({ data }) => {
    const { backend, request } = await privateRequest()
    return readActivityPage(data, createPrivateTransport(backend, request, ["/v2/activity"]), request.signal)
  })
