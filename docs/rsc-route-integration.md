# Shared route tree

The SPA now obtains its route tree from createGardenRouteTree. The factory preserves all 26 original route definitions and search validators, including the track loader and lazy detail routes. This is a prerequisite for Start integration, not a claim that those routes are SSR-safe. The original Shell starts sync and OCR and imports browser dependencies; it must remain client-only until those dependencies are audited. Keep the Start generated tree separate until a supported single-router integration is verified. No private data on the public lab.

The shared route list is now independently exported as createGardenRoutes(parent). Start root and router share the request-local QueryClient context. OriginalShell is a mount-gated adapter, not yet registered as a route. Before activation, resolve router Register type ownership and verify browser dependency compilation. Do not mount two routers.
