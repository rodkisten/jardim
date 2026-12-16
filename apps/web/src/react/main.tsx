import { createRoot } from "react-dom/client"
import { captureError } from "../app/observability/client"
import { GardenBrowserApp, initializeGardenBrowser } from "./browser-app"
initializeGardenBrowser()
const root = document.getElementById("root")
if (!root) throw new Error("Missing React root")
createRoot(root, {
  onCaughtError: (error) => captureError(error, "react"),
  onUncaughtError: (error) => captureError(error, "react"),
  onRecoverableError: (error) => captureError(error, "react"),
}).render(<GardenBrowserApp />)
