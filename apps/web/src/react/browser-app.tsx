import "@fontsource-variable/fraunces"
import "@fontsource-variable/inter"
import "./shadcn.css"
import { PwaStatus } from "../components/PwaStatus"
import { initializeAccent } from "../hooks/useAccent"
import { initializeTheme } from "../hooks/useTheme"
import { QueryClientProvider } from "@tanstack/react-query"
import { queryClient } from "./query-client"
import { RouterProvider } from "@tanstack/react-router"
import { router } from "./router"
import "@rodkisten/girassol/react/theme.css"
import "./shell.css"
import "./motion.css"
import posthog from "posthog-js"
import { PostHogProvider } from "@posthog/react"
import { StartupBoundary } from "../app/StartupBoundary"
import { initializeTelemetry } from "../app/telemetry"
import { initializeErrorReporting } from "../app/observability/client"
export function initializeGardenBrowser() {
  initializeErrorReporting()
  initializeTheme()
  initializeAccent()
  initializeTelemetry()
}
export function GardenBrowserApp() {
  return (
    <StartupBoundary>
      <PostHogProvider client={posthog}>
        <QueryClientProvider client={queryClient}>
          <PwaStatus />
          <RouterProvider router={router} />
        </QueryClientProvider>
      </PostHogProvider>
    </StartupBoundary>
  )
}
