import { renderToReadableStream } from "@vitejs/plugin-rsc/rsc"
import { Root } from "./root"
import { parseReading } from "./readings"

export type Payload = { root: React.ReactNode }

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== "GET")
      return new Response("Method not allowed", { status: 405 })
    const url = new URL(request.url)
    if (url.pathname !== "/" && url.pathname !== "/_.rsc")
      return new Response("Not found", { status: 404 })
    const id = parseReading(url.searchParams.get("reading"))
    if (!id) return new Response("Not found", { status: 404 })
    const stream = renderToReadableStream<Payload>({ root: <Root id={id} /> })
    if (url.pathname === "/_.rsc")
      return new Response(stream, {
        headers: {
          "Content-Type": "text/x-component; charset=utf-8",
          "Cache-Control": "private, no-store",
        },
      })
    const { renderHTML } = await import.meta.viteRsc.loadModule<
      typeof import("./entry.ssr")
    >("ssr", "index")
    return renderHTML(stream)
  },
}
