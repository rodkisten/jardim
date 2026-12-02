# Operação Raízes

## 01 · Composer generation fence

Dexie v3 adds a durable generation record. Clearing a draft advances the generation even when the draft row disappears. Explicit undefined revisions are guarded; legacy unconditional maintenance calls remain supported. Old tabs cannot recreate a cleared draft using an empty revision. Legacy localStorage is ignored after a recorded clear. ## 02–08 · Publication and integrity baseline

GardenDB v5 stores publication receipts keyed by durable composer revision, atomically with memory, attachments and delivery operation. Reopening a committed draft clears it with CAS. Vault audit uses a consistent snapshot and includes capsules and revisions; restoration considers existing capsule and revision references. Cloud acknowledgements must match the sent mutation; stale legacy pull pages are discarded. Cultural indexing skips superseded snapshots. Settings exposes reactive counts and an explicit read-only storage audit.

Remaining limits: vault format still excludes original media and drafts; no automatic backup schedule, no production migration verification, no full cross-database atomicity, no receipt retention policy, and no benchmark or mobile visual validation. The audit does not delete orphaned files.
