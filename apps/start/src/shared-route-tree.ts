import { TimelineSsr } from "./timeline-ssr"
import { HomeSsr } from "./home-ssr"
import { AcervoRsc } from "./acervo-rsc"
import { FaithRsc } from "./faith-rsc"
import { Route as root } from "./routes/__root"
import { createGardenRoutes } from "../../web/src/react/route-tree"
// Explicit client-only policy for local-first routes until server data contracts exist.
export function createWorkspaceRouteTree() {
  return root.addChildren(
    createGardenRoutes(root, {
      clientOnly: true,
      homeComponent: HomeSsr,
      timelineComponent: TimelineSsr,
      faithComponent: FaithRsc,
      acervoComponent: AcervoRsc,
    }),
  )
}
