# Runtime boundaries

Shared external stores now return stable default server snapshots rather than browser state. Browser preferences and IndexedDB remain local. The existing SPA singleton is not used for Start requests; createGardenQueryClient is the factory for that integration. HomeDimensions is extracted from the real HomePanels, retaining the original routes, labels and icons. Do not expose production data through the public lab. Next: workspace-native Start entry and client-only route bridge; preserve original routes and PWA.
