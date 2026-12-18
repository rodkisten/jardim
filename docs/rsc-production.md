# Jardim RSC production

## Workers

- jardim: existing backend, D1, R2, AI and scheduled jobs.
- jardim-frontend: production TanStack Start frontend.
- jardim-start: isolated release candidate.
- jardim-start-workspace: development preview.

## Deployment

The main workflow builds both application layers, applies
database migrations and deploys the backend before the frontend.

The production frontend communicates with the backend through
the JARDIM_BACKEND service binding.

The production custom domain remains attached to the existing
backend until the explicit cutover operation.

## Cutover requirements

- Successful main deployment.
- Production frontend smoke tests.
- Authenticated browser verification.
- Verified Cloudflare domain ownership.
- Documented rollback operation.

## Rollback

Keep the existing backend and compatibility SPA artifacts until
the RSC frontend has been validated on the production domain.

Restore the domain to the existing backend if the cutover fails.

## Data

No new D1 database or R2 bucket is required.

Do not delete existing browser IndexedDB databases or unrelated
service worker caches during the migration.

## Remaining cleanup

After production stabilization, remove the compatibility SPA
entrypoint and build pipeline, while preserving backend OCR
assets and userscript downloads.
