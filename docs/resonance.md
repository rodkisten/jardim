# Resonance

Stacked on `feat/rsc-lab`.

## Scope

- Spotify: album details, paginated tracks, artists and available release metadata.
- Last.fm: community tags, album descriptions and available global listening metrics.
- Wikipedia/Wikidata: sourced editorial context, language fallback and identity matching.
- MusicBrainz: release groups, editions, identifiers and available credits.
- Jardim: deduplicated personal listening history, track rankings, dates and known listening duration.
- Internal navigation for albums, tracks, artists and genres; external Spotify action only on detail pages.

## Architecture

Independent server-side providers, validated identifiers, bounded requests, persistent cache, explicit source attribution and independent section failures. Never expose provider credentials. Distinguish community tags from official genres, personal counts from global counts and unknown duration from zero.

## Acceptance

- Mobile-first Garden UI, accessible navigation and loading/error/empty states.
- No invented metadata; honor provider attribution and usage restrictions.
- Regression tests for identity matching, pagination, partial provider failures and listening deduplication.
- Typecheck on VPS, CI and isolated preview before merge into `feat/rsc-lab`.

Implementation pending.
