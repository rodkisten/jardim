# Cloud Sync Production

## Consent and monotonic revisions

Automatic bidirectional sync requires explicit v2 consent; v1 does not migrate automatically. The cycle pulls and safely hydrates before capture/push, then pulls and hydrates again. Successful pushes cannot regress cached remote or baseline revisions. Existing queues are preserved. Manual consent explicitly includes reconciliation.

## Remaining gates

- Live Neon runtime credentials and authenticated round-trip verification.
- Tombstones and conflict resolution without silently discarding local edits.
- Partial pull handling, lost-response idempotency, and concurrent-device tests.
- Browser validation and CI/typecheck. No production data was sent by this change.

## Consolidated hardening

Paused conflicts remain in the outbox and block capture, hydration and sending; archived decisions use unique keys. Explicit cloud deletion is staged against an acknowledged revision; remote tombstones remove only unchanged local rows on other devices. The initiating device preserves its local copy. Staging uses the same Web Lock as capture and push. Automatic initial reconciliation stops on incomplete pulls. Dashboard shows paused and cached counts and explicit deletion staging.

Remaining: true remote-choice adoption with local compare-and-swap, durable pagination cursor, lost-response idempotency, cross-device integration tests, authenticated Neon runtime verification. Do not infer completion from deploy alone. No live personal data was transferred by this commit.

## Recovery checkpoints

Dexie v4 persists per-collection cursors atomically with page data. Per-collection Web Locks serialize scans. Completed scans reset their cursor; subsequent full scans discover changes before the cursor. A 409 can acknowledge an equivalent cached immediately succeeding revision, which proves convergence at that revision, not request identity or current server state. True server idempotency remains pending. Added unit cases for equality and tombstones; execution pending.

## Server idempotency migration

004_sync_receipts.sql introduces owner-scoped receipts, RLS and transaction advisory locks. Successful CAS writes and receipts commit together. Reusing an ID with a different request returns conflict; replay returns the original record. API accepts optional mutationId for compatibility. Client activation is intentionally deferred until migration and authenticated runtime checks pass. Receipts contain historical payloads: retention/privacy policy must be established before activation. Migration not applied by this commit.

## Migration 004 applied (2026-11-30)

Applied to Neon project misty-butterfly-79726576, database jardim_insights. Synthetic sequential replay returned revision 1 twice, mismatched reuse returned zero rows, one receipt was observed, and the transaction was rolled back. Runtime role has receipt SELECT/INSERT and gateway EXECUTE grants but remains NOLOGIN; SET ROLE was denied. Client now sends the persisted outbox UUID, and rebasing a conflict creates a fresh UUID. Authenticated Worker round-trip, concurrent replay tests and receipt retention policy remain outstanding.
