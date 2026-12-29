# LIFE · Status

LIFE.01A: candidate implementation, validation pending. Synthetic-only local database; no shared DB migration, remote sync, owner isolation or production deployment. Route /life requires existing authenticated capability and VITE_LIFE_ALPHA=true at build time. No real personal data until privacy gates pass.

## Native CI recovery

Run [52421311946](https://github.com/rodkisten/jardim/actions/runs/52421311946): install and 3 temporal tests passed; format (4 files), lint (507 new baseline findings), build (missing #tanstack-start-entry), preparatory typecheck and WebKit (unsupported Ubuntu 26.04) failed. Recovery pins Ubuntu 24.04, emits canonical format patch without bypassing format gate, requests JSON lint diagnostics and compares original base build/lint. No release or authenticated UI validation yet.

## R3

Run 52427068097: temporal tests and WebKit reload persistence PASS; baseline build PASS, candidate build FAIL; both lint FAIL. Canonical format patch committed as f4d179ff. Split three extra React components and removed direct RSC server-function dependency from LIFE route in favor of fail-closed session HTTP check; endpoint reachability and build pending validation. No real data or release.

## R5 quality recovery

Run 52427469221: build, TS7, temporal tests and WebKit persistence PASS. Lint baseline 588 errors; candidate 589, with one additional journalRoutes complexity violation (16 > 15). No diagnostics in LIFE feature files. Applied exact Oxfmt patch for EventEditor and extracted LIFE route factory to restore journal complexity. Revalidation pending; global baseline remains failing. No preview or release.

## LIFE.02 interface candidate

Implemented free-text seed capture, inbox/timeline navigation, narrative editing and semantic card layout. Local synthetic alpha only; no sync, media, people or real-data readiness. UI smoke deferred by user; CI gates retained. Candidate not yet validated.

## LIFE.03 candidate

Local Dexie v2 adds context entities (people, relationships, chapters), optional event associations, creation/editing and context labels. Existing entries remain readable. No remote sync, deletion, identity merge or real-data readiness. CI pending.

## LIFE.04 candidate

Dexie v3 adds local file blobs linked to existing entries, album navigation, file selection, previews via existing GardenTweetVideo, download and confirmed removal. 50 MiB per file. File modification time retained separately; EXIF extraction deferred (no installed parser confirmed). No remote upload, real-data readiness or browser validation.

## Reuse first R01

Reused DiaryEditor and ImageViewer; existing GardenTweetVideo retained. RichDocument persisted alongside narrative. See REUSE-AUDIT.md for inspected contracts and blockers. Candidate awaiting CI; no migration or cloud upload.

## Reuse R02 candidate

Shared ComposerMedia and VoiceRecorder integrated with scoped local recovery and Studio catalog bypass. VoicePlayer reused with remote transcript disabled for local assets. Original blobs retained; recovery drafts intentionally retained until durable acknowledgement is implemented. R03 shared DB migration and inline media context pending. No runtime validation yet.

## R03 partial candidate

Reuses image optimization and detached blob helper, retains originals, provides existing MediaContext for editor attachments, and keeps recorder mounted during persistence. Shared database migration and durable recovery acknowledgement remain pending. No upload or deletion introduced.

## R03.1 candidate

GardenDB v8 dedicated private LIFE tables; legacy copy transaction with receipt, no deletion, no publication queue. Editor import dispatches existing insertion event after durable commit. Recovery acknowledgement still pending. CI not yet verified.

## R03.2 candidate

Scoped recording persistence now awaits the LIFE transaction before removing recovery. Stable recording IDs make retry idempotent. CI and migration tests remain pending.

## R03 gate candidate

Corrected MediaContext import and added WebKit migration replay and legacy blob preservation assertions. Recording retry test and canonical CI results still pending.

## R03 validation evidence

Run 52500258256: build, typecheck, LIFE unit tests and persistent WebKit migration/replay/legacy preservation/recording retry passed. Canonical format patch applied. Global lint remains failing on baseline and candidate; final CI pending. No production deployment.

## Neon runtime readiness

Repository security documentation identifies `jardim_sync_app` as the LOGIN identity inheriting `jardim_sync_runtime` (NOLOGIN). The API previously required the group role as the connection username. Align the API with the documented restricted login. Credential provisioning and migration 007 remain unverified. LIFE checks cloud readiness before uploading. No database credentials or personal records were accessed.
