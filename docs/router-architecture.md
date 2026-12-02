# Jardim URL-first

TanStack Router owns navigation, filters, tabs, selections and overlays. Use typed validateSearch, Link and useNavigate. Preserve unrelated search keys. Use replace for continuous input and push for deliberate navigation. Use Browser History and clean SPA paths. Legacy root hash routes are converted with replaceState before router initialization; ordinary anchors remain intact. Worker serves authenticated index.html for deep links; Service Worker handles known UI routes only, not API requests. Route definitions are grouped into journal, culture and system factories with typed parent routes. Public paths and search contracts remain unchanged. Router-wide error recovery and not-found views are provided. The root router now has a typed QueryClient context sharing the provider instance. Preload stale time is zero so future query-backed loaders delegate freshness to React Query. Nested URL layouts and concrete query loaders remain a separate migration.

Dexie owns durable data; React Query owns remote state. React state owns transient interactions and unsaved forms. Never put secrets or diary content into URLs. Use opaque record IDs.

Examples: /search?q=..., /insights?tab=music, /memories/$id?mode=edit, /?overlay=command. Delete mode only opens confirmation.

Verify reload, back/forward, invalid parameters and direct entry before merging. Audit remaining component navigation incrementally.
