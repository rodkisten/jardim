# Spotify Turbo — performance and recovery

Client-side budgets (targets, not observations):

| Stage | Budget |
|---|---:|
| API / preview queue | 250 ms |
| API / preview network | 3000 ms |
| Artwork ready (enabled surface to image load) | 1500 ms |
| Instrumented click to detail commit | 500 ms |
| Playlist page (fetch + parse) | 2500 ms |

The existing performance reporter submits sampled static operation names to Rustrak, capped globally at 20 reports/minute. Counters are sampled at 2%, timings at the existing 10% rate. Budget breaches use the suffix `.over_budget`. Request queue/network measures actual shared work; join counts measure consumers. Preview tier counts are for asynchronous lookups, not repeated render reads. Preview network can return cached data for failed responses; inspect preview.error/rate_limit alongside timing. Artwork readiness measures successful image loads, not placeholders. Navigation timing covers instrumented artwork cards, cultural history and playlist rows, not external links or all router transitions.

`spotifyPerformanceSnapshot()` returns in-process counts and p50/p95 of the latest 128 durations per metric. Reload resets the snapshot; it is not persisted. No URL, Spotify ID, playlist contents, OAuth token, or user identity is sent in operation names. Rustrak spans are sampled, not exact aggregate counters.

Playlist pages remain in component memory only (up to three pages and 30 seconds for reuse); the React Query GC remains zero. No new IndexedDB, storage, API cache or database schema. A 401/403/404 clears the page cache and hides previous data. Offline state is explicit, reconnect only revalidates eligible queries, and 429/503 respect the retry window. Existing 20-item pagination bounds the rendered list without virtualization.

Compare cold/warm iPhone Safari runs using the same network and routes, and report sample sizes, p50/p95, errors, cache-hit/joins and budget breach rate. No production measurements are asserted by the implementation or build/deploy gates.
