import type { ReadingFetch } from "../../../web/src/features/faith/components/scriptorium-source"
import { createPrivateTransport, type Backend } from "./private-transport"

export function createReadingTransport(backend: Backend | undefined, incoming: Request): ReadingFetch {
  return createPrivateTransport(backend, incoming, ["/faith/scriptorium/units", "/faith/scriptorium/stats"])
}
