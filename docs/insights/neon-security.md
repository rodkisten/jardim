# Neon Insights security baseline

Applied to `jardim_insights` on project `misty-butterfly-79726576`.

## Runtime identities

`jardim_insights_app` inherits `jardim_insights_runtime`; `jardim_sync_app` inherits `jardim_sync_runtime`. Both are LOGIN, INHERIT, NOBYPASSRLS, NOCREATEDB, NOCREATEROLE. Password provisioning remains pending. Never use the owner in the Worker.

Effective SELECT/INSERT and schema USAGE were audited for all 16 tables for both identities. Insights can read catalog and access its five analytical tables; Sync can access only its two jardim tables. Neither can access collectors. Twelve tables now have RLS. Five collectors tables (sources, activities, media, sync_runs, devices) have ENABLE and FORCE RLS and owner_scope policies targeting insights_runtime, with no new grants.

## Request boundary

Use a verified authenticated owner ID, never a client-supplied owner ID. Set `jardim.owner_id` via parameterized `set_config` with transaction-local scope on the same connection as every protected query. Never expose SQL or database credentials to clients. Disable Hyperdrive query caching for tenant-scoped queries until isolation is proven.

## Remaining gates

- Provision credentials securely and test actual restricted logins.
- Verify missing context, two synthetic tenants, rejected cross-tenant writes, rollback and connection reuse.
- Keep collectors inaccessible until an explicit access contract is defined.
- Reconcile applied security DDL with the existing migration history before automated deployment.
- Add independent Drizzle/Postgres package and Hyperdrive bindings; preserve Prisma/D1.
- Run migrations with a separate privileged identity, never runtime credentials.

No tenant isolation test has passed yet: previous SET ROLE attempt returned SQLSTATE 42501. Catalog privilege checks are not a substitute for actual RLS tests.
