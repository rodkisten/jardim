# Jardim development instructions

- Read `README.md` before changing product scope; update its progress only for implemented, validated work.
- Run formatting and `pnpm check` before publishing changes; preserve the shared Prettier configuration and do not hand-minify code.
- Never commit secrets or generated build artifacts.
- Keep focused comments for important business rules, invariants, security boundaries, and compatibility decisions.
- Use the pinned pnpm version and frozen `pnpm-lock.yaml`; declare imports through package exports and list each workspace dependency explicitly.
- Preserve `infra/cloudflare/migrations/0001_foundation.sql`. Never reset or recreate production databases.

## React application

The production SPA uses React 19, TanStack Router, and the React Girassol entrypoint. New UI must use React and semantic design tokens. Prefer existing packages and keep imports within feature boundaries. The retired Solid 2 app and compiler are not supported. Check TypeScript, lint, build, and Vitest before merging.
