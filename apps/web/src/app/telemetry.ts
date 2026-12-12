import posthog from "posthog-js";

export function initializeTelemetry() {
  const token = import.meta.env.VITE_POSTHOG_PROJECT_TOKEN;
  try {
    if (token)
      posthog.init(token, {
        api_host:
          import.meta.env.VITE_POSTHOG_HOST || "https://us.i.posthog.com",
        autocapture: false,
        capture_pageview: false,
        capture_pageleave: false,
        disable_session_recording: true,
        disable_surveys: true,
        advanced_disable_feature_flags: true,
        person_profiles: "never",
        persistence: "memory",
        before_send: (event) => {
          if (!event || !event.event.startsWith("jardim_spotify_")) return null;
          const stage = event.properties?.stage;
          event.properties = {
            distinct_id: event.properties?.distinct_id,
            stage,
          };
          return event;
        },
      });
  } catch (error) {
    console.warn("PostHog indisponível", error);
  }
}
