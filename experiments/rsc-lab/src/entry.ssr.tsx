import { createFromReadableStream } from "@vitejs/plugin-rsc/ssr"
import { use } from "react"
import { renderToReadableStream } from "react-dom/server.edge"
import { injectRSCPayload } from "rsc-html-stream/server"
import type { Payload } from "./entry.rsc"

export async function renderHTML(stream: ReadableStream<Uint8Array>) {
  const [server, browser] = stream.tee()
  let payload: Promise<Payload>
  function Document() {
    payload ??= createFromReadableStream<Payload>(server)
    return use(payload).root
  }
  const html = await renderToReadableStream(<Document />, {
    bootstrapScriptContent:
      await import.meta.viteRsc.loadBootstrapScriptContent("index"),
  })
  return new Response(html.pipeThrough(injectRSCPayload(browser)), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
    },
  })
}
