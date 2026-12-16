import {
  createFromReadableStream,
  createFromFetch,
} from "@vitejs/plugin-rsc/browser"
import { startTransition, useEffect, useState } from "react"
import { hydrateRoot } from "react-dom/client"
import { rscStream } from "rsc-html-stream/client"
import type { Payload } from "./entry.rsc"

async function main() {
  const initial = await createFromReadableStream<Payload>(rscStream)
  function BrowserRoot() {
    const [payload, setPayload] = useState(initial)
    useEffect(() => {
      let active: AbortController | undefined
      async function navigate(url: URL) {
        active?.abort()
        const controller = new AbortController()
        active = controller
        const flight = new URL("/_.rsc", url)
        flight.search = url.search
        try {
          const next = await createFromFetch<Payload>(
            fetch(flight, {
              signal: controller.signal,
              cache: "no-store",
            }).then((response) => {
              if (!response.ok) throw new Error("Flight request failed")
              return response
            }),
          )
          if (!controller.signal.aborted)
            startTransition(() => setPayload(next))
        } catch {
          if (!controller.signal.aborted) location.replace(url.href)
        }
      }
      function click(event: MouseEvent) {
        if (
          event.defaultPrevented ||
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        )
          return
        const anchor =
          event.target instanceof Element
            ? event.target.closest<HTMLAnchorElement>("a[data-rsc-nav]")
            : null
        if (
          !anchor ||
          anchor.origin !== location.origin ||
          anchor.pathname !== "/" ||
          anchor.hasAttribute("download") ||
          (anchor.target && anchor.target !== "_self")
        )
          return
        event.preventDefault()
        history.pushState(null, "", anchor.href)
        void navigate(new URL(anchor.href))
      }
      function pop() {
        void navigate(new URL(location.href))
      }
      document.addEventListener("click", click)
      window.addEventListener("popstate", pop)
      return () => {
        active?.abort()
        document.removeEventListener("click", click)
        window.removeEventListener("popstate", pop)
      }
    }, [])
    return payload.root
  }
  hydrateRoot(document, <BrowserRoot />)
}
void main()
