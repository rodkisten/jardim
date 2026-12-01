# Cloud Sync Production

## Consent and monotonic revisions

Automatic bidirectional sync requires explicit v2 consent; v1 does not migrate automatically. The cycle pulls and safely hydrates before capture/push, then pulls and hydrates again. Successful pushes cannot regress cached remote or baseline revisions. Existing queues are preserved. Manual consent explicitly includes reconciliation.

## Remaining gates

- Live Neon runtime credentials and authenticated round-trip verification.
- Tombstones and conflict resolution without silently discarding local edits.
- Partial pull handling, lost-response idempotency, and concurrent-device tests.
- Browser validation and CI/typecheck. No production data was sent by this change.
