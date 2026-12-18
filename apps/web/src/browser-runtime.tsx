import { useEffect, type ReactNode } from "react";
import { PostHogProvider } from "@posthog/react";
import posthog from "posthog-js";
import { PwaStatus } from "./components/PwaStatus";
import { initializeTheme } from "./hooks/useTheme";
import { initializeAccent } from "./hooks/useAccent";
import { initializeTelemetry } from "./app/telemetry";
import {
  initializeErrorReporting,
  captureError,
} from "./app/observability/client";

let initialized = false;

export function initializeGardenClient() {
  if (typeof window === "undefined" || initialized) return;

  initialized = true;

  initializeErrorReporting();

  for (const initialize of [
    initializeTheme,
    initializeAccent,
    initializeTelemetry,
  ]) {
    try {
      initialize();
    } catch (error) {
      captureError(error, "react");
    }
  }
}

export function BrowserRuntime() {
  useEffect(() => {
    initializeGardenClient();
  }, []);

  return <PwaStatus />;
}

export function BrowserTelemetryProvider({
  children,
}: {
  children: ReactNode;
}) {
  return <PostHogProvider client={posthog}>{children}</PostHogProvider>;
}
