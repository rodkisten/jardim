import type { Backend } from "./private-transport"

export async function gatewayRequest(request: Request, backend?: Backend): Promise<Response | undefined> {
  const url = new URL(request.url)
  const login = url.pathname === "/auth/login"
  const logout = url.pathname === "/auth/logout"
  const api = /^\/(?:v1|v2|faith|ocr)\//.test(url.pathname)
  if (!login && !logout && !api) return
  const headers = { "Cache-Control": "private, no-store" }
  if (!backend) return Response.json({ error: "Backend indisponível" }, { status: 503, headers })
  // Only session login/logout may mutate the original backend during this preview.
  if (!["GET", "HEAD"].includes(request.method) && !((login || logout) && request.method === "POST"))
    return Response.json({ error: "Preview somente leitura" }, { status: 405, headers })
  if (request.method === "POST" && request.headers.get("origin") !== url.origin)
    return Response.json({ error: "Origem inválida" }, { status: 403, headers })
  const forwarded = new Headers()
  for (const name of ["accept", "content-type", "range", "if-none-match", "origin"]) {
    const value = request.headers.get(name)
    if (value) forwarded.set(name, value)
  }
  const token = request.headers.get("cookie")?.match(/(?:^|;\s*)__Host-jardim=([a-f0-9]{64})(?:;|$)/)?.[1]
  if (token) forwarded.set("cookie", "__Host-jardim=" + token)
  const ip = request.headers.get("CF-Connecting-IP")
  if (ip) forwarded.set("CF-Connecting-IP", ip)
  const response = await backend.fetch(new Request(request, { headers: forwarded, redirect: "manual" }))
  const output = new Headers(response.headers)
  output.set("Cache-Control", "private, no-store")
  output.delete("access-control-allow-origin")
  output.delete("access-control-allow-credentials")
  if (!login && !logout) output.delete("set-cookie")
  const location = output.get("location")
  if (location && new URL(location, url).origin !== url.origin) {
    await response.body?.cancel()
    return Response.json({ error: "Redirecionamento não permitido" }, { status: 502, headers })
  }
  return new Response(response.body, { status: response.status, headers: output })
}
