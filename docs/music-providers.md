# Music providers

Spotify recently played (OAuth user-read-recently-played, 50 items per page) and Last.fm recent tracks (API key, up to 200 per page) have separate normalization adapters. MusicBrainz remains the metadata lookup. Essentia is a planned local-audio analyzer, not a Spotify stream analyzer.

The registry describes intended capabilities, not validated credentials. API adapters do not treat track duration as played duration. Stable identifiers ensure replay within one provider; cross-provider and ZIP/API deduplication must be resolved before merging histories. No automatic requests or credentials are introduced by this foundation.

Last.fm gateway uses Worker secrets LASTFM_API_KEY and LASTFM_USERNAME. Both providers now have authenticated history endpoints and a bounded five-page manual sync. Dexie v2 persists separate backfill checkpoints and recent-sync timestamps. Recent sync starts at the newest page; backfill resumes after the last successfully ingested page. A crash between ingestion and checkpoint is replay-safe. Last.fm page numbers can shift as new scrobbles arrive; a fixed time window is still needed. Cross-provider reconciliation remains pending.

Next: authenticated Worker endpoints, credential storage, cursor persistence, provider status UI, bounded retries, tests and cross-source reconciliation. Keep history in Dexie; only navigational filters belong in TanStack Router. Never include tokens in URLs or logs.

References: https://developer.spotify.com/documentation/web-api/reference/get-recently-played and https://www.last.fm/api/show/user.getRecentTracks
