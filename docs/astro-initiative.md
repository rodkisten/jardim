# Jardim Astro — observatório

## Auditoria inicial

Astro.tsx already contains tropical geocentric SkyChart, date/time UTC, local profiles, historical timezone offsets, lunar calendar, comparison, oracle and reorderable panels. SkyChart has equal-house default, local house system/planet/aspect controls and hardcoded violet SVG colors. No sidereal implementation was verified.

## First delivery

URL-first view selection and natal chart disclosure via TanStack Router. Existing overview and persisted layout retained; layout editing exposes all panels. Profile editing opens the profile section. Birth data stays in Dexie; URLs contain opaque IDs only.

## Oracle

Astro sends current and optional natal planetary positions with explicit consent, not raw birth details. Settings > intelligence stores additional Astro and Faith instructions locally in Dexie. Server baseline prompts remain active. Custom Faith generations bypass persistent server cache; existing local studies remain until regenerated. No live AI call verified.

## Context Engine

Deterministic cross-chart aspects use the existing tropical engine and its orb thresholds, including same-planet returns and zodiac wraparound. The 20 closest aspects and lunar phase/illumination accompany the oracle request. The URL selects current instant (default) or selected sky. Unit tests cover wraparound, opposition, exclusion and returns. Houses and sidereal mode are not included yet.

## Next

- Audit astro-engine, astro-houses and reference fixtures before changing calculations.
- Explicit tropical/sidereal modes, documented ayanamsha and reference tests; no invented precision.
- Move chart and comparison navigation controls to typed URL state.
- Semantic violet tokens and accessible chart legend.
- Transit explorer and optional links to memories; distinguish astronomical calculations from symbolic interpretations.
- Verify date validity, historical timezone ambiguities and unknown birth time.
