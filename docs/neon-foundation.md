# Neon Foundation operations

Target: project jardim-insights, database jardim_insights.

The GitHub production environment must expose NEON_DATABASE_URL for the
restricted jardim_sync_app login. The Worker secret of the same name is
independent. Never paste connection strings in issues, logs or commits.

Migration 007 requires a separately authorized migration identity. Do not
grant DDL to the runtime role. Apply infra/neon/007_life.sql through the
authorized database administration channel before running the synthetic
diagnostic. Existing records and RLS must be preserved.

Workflow 52517723032 failed before connecting because the runtime secret
was unavailable. This does not establish the state of the Worker secret.

The diagnostic uses a unique synthetic owner and asserts write, replay,
mismatched receipt rejection and owner visibility inside a transaction
that deliberately aborts with P7001. No personal records are used.
A successful direct SQL diagnostic does not replace an authenticated
Worker round-trip.
