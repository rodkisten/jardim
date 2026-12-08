# Cultural archive import

## Supported archives

- Spotify Extended Streaming History: match `Streaming_History_(Audio|Video)_*.json`, including split years. Read `ts`, `ms_played`, track/artist/album metadata, episode/show metadata and audiobook identifiers. Preserve UTC timestamps and distinguish content types. Ignore IP, country, device and account data.
- Netflix: match `CONTENT_INTERACTION/ViewingActivity.csv` by suffix. Read `Profile Name`, `Start Time`, `Duration`, `Title` and `Supplemental Video Type`. Require explicit profile selection. Ignore account, billing, IP and device files. Parse CSV quoting and BOM correctly. Treat start times as UTC subject to export documentation verification.

## Delivery

1. Inspect ZIP entries locally, enforce decompression and entry limits, and parse in a worker. Never upload the original archive.
2. Normalize records and show counts, date range, profiles and rejected rows before confirmation.
3. Persist bounded batches with deterministic identity and resumable checkpoints. Preserve distinct repeated plays and avoid duplicate imports.
4. Enrich metadata asynchronously, without blocking ingestion or editor typing.
5. Group and virtualize timeline rendering. Test with synthetic fixtures only; never commit personal exports.

## Acceptance

Repeated imports are idempotent; cancellation and resume are supported; malformed rows are reported; unrelated archive entries are ignored; the editor remains responsive. Run typecheck on VPS before deployment.
