# Timeline 3.0

## First delivery

- URL-backed editorial (default), compact and album density; existing compact URLs remain compatible.
- Day headers with day, month/year, weekday and count; chronological grouping preserved.
- Compact rows reduce card chrome and tags; album uses a two-column grid with existing rich previews.
- Horizontal period filters, collapsible advanced filters and new-memory action.

## Next

Calendar strip with URL anchor, adaptive media-first album tiles, bounded previews, filter drawer, sticky dates, progressive rendering, shared transitions and accessibility/browser verification. Existing rich block ordering preserved; album is a grid, not masonry. No tests or deploy verified yet.

## Calendar navigation

URL date validation rejects impossible dates. Weekly strip uses date-only UTC arithmetic and local-day memory counts, with day selection, week navigation, native date picker and return to today. Counts are unfiltered totals; filters still apply to results. Day headers are sticky within their sections. Browser layout and native date picker behavior require verification. Tests not run.
