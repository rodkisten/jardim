# Garden RSC Lab

Base: `feat/studio`. Experimental branch: `feat/rsc-lab`.

## Migration contract

- Keep the existing SPA build, Worker routes, database, and production deployment unchanged during the experiment.
- Prototype TanStack Start and Vite RSC in an isolated workspace with synthetic data and no production bindings or cron triggers.
- Preserve the offline CSR shell and Dexie outbox. Never precache authenticated HTML or Flight responses.
- Create a router and QueryClient per server request; retain a browser singleton only on the client.
- Move legacy URL normalization and theme, accent, PostHog, PWA and browser error-reporting initialization behind browser-only entry points.
- Keep editor, audio studio, IndexedDB, and media interactions client-side.
- Pin compatible React, Vite, Start and RSC versions after checking peer dependencies and update the workspace lockfile.

## Verified source inventory

- `apps/web/src/react/main.tsx`: createRoot and browser bootstrap.
- `apps/web/src/react/router.tsx`: programmatic route tree, module-scope window access and browser history.
- `apps/web/index.html`: CSR entry.
- `apps/web/src/sw.js`: authenticated offline shell and Workbox precache.
- `vite.config.ts`: smooth corners, OCR assets, PWA and Rustrak sourcemaps.
- `wrangler.jsonc`: production Worker, assets, D1, R2, AI, cron and Orb Media bindings.

## Acceptance gates

1. Isolated build and local Worker smoke test with synthetic data.
2. SSR HTML and streamed RSC content, interactive client island and client navigation.
3. No cross-request query or session state; authenticated responses private/no-store.
4. Compare CSR, SSR and RSC using identical content and cold/warm runs; record JS bytes, Flight bytes, TTFB, LCP and Worker CPU.
5. Existing SPA build and VPS typecheck pass; offline, editor and Studio regression tests pass before integration.
6. Preview deployment must use an independent Worker name and no production routes or bindings.

Status: inventory complete for the files above; runtime prototype and validation pending.
