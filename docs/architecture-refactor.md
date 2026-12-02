# Jardim architecture migration

## Baseline

Production entrypoint: `apps/web/index.html` → `src/react/main.tsx` (React + TanStack Router). The root `src/main.tsx` is a separate Solid legacy application, still exposed by explicit legacy build scripts. Do not delete it until its imports, tests and build contracts are audited.

## Target

- `app`: bootstrap, providers, router composition and startup error handling.
- `routes`: thin route composition.
- `features/<domain>`: domain-owned components, hooks, services and pure functions.
- `shared`: genuinely cross-domain UI and utilities.
- Keep existing URLs, storage schemas, API contracts and visual behavior unchanged during migration.
- Extract meaningful components, not arbitrary line-count fragments. Avoid new generic utils dumping grounds.

## First slice

Extract startup error boundary and telemetry initialization from the React entrypoint. Preserve the existing privacy filter and provider order. Keep React files excluded from the Solid typecheck and included in the React typecheck.

## Next slices

Audit legacy references; migrate router and providers; split diary/editor, then remaining domains; modularize API and capture userscript. Remove obsolete code only after dependency and test verification.
