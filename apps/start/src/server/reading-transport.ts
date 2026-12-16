import type { ReadingFetch } from "../../../web/src/features/faith/components/scriptorium-source"

type Backend = { fetch(request: Request): Promise<Response> }

// A service binding must point to an authenticated Jardim backend.
// Never fall back to a public origin or forward arbitrary request headers.
export function createReadingTransport(
  backend: Backend | undefined,
  incoming: Request,
): ReadingFetch {
  return async (path, init) => {
    const url = new URL(path, "https://jardim.internal")
    if (
      url.origin !== "https://jardim.internal" ||
      !["/faith/scriptorium/units", "/faith/scriptorium/stats"].includes(
        url.pathname,
      )
    ) {
      return new Response(null, { status: 403 })
    }
    const token = incoming.headers
      .get("cookie")
      ?.match(/(?:^|;\s*)__Host-jardim=([a-f0-9]{64})(?:;|$)/)?.[1]
    const cookie = token ? `__Host-jardim=${token}` : undefined
    if (!backend || !cookie)
      return new Response(null, { status: backend ? 401 : 503 })
    const response = await backend.fetch(
      new Request(url, {
        method: "GET",
        headers: { cookie, accept: "application/json" },
        signal: init.signal,
        redirect: "manual",
        cache: "no-store",
      }),
    )
    const headers = new Headers()
    headers.set("cache-control", "private, no-store")
    headers.set(
      "content-type",
      response.headers.get("content-type") ?? "application/json",
    )
    if (response.status >= 300 && response.status < 400)
      return new Response(null, { status: 401, headers })
    return new Response(response.body, { status: response.status, headers })
  }
}
