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

## Consolidated presentation pass

Content classification uses stored tags, links and attachment markers; album spans full width for rich media/reflections and half width for short notes. Daily summaries are deterministic counts of displayed entries, not generated narratives. Native modal filter sheet, month navigation and 30-entry progressive loading added. Rich previews bound child/text counts and avoid expensive technical rendering. This is not viewport virtualization or masonry; month navigation is horizontal rather than a scroll-synchronized side ruler. Full group totals, accessibility and Safari verification remain pending. No lint/format run per user exception; tests/build not verified.

## Motion pass

Scoped CSS entry stagger (40ms, capped at five), 350ms card reveal, 250ms week reveal, press feedback, and native dialog discrete transitions. FLIP uses previous card rectangles to animate surviving visible cards on layout changes without remounting media. Reduced motion disables both CSS and FLIP. Native dialog exit depends on browser support; no browser or build verification yet. FLIP is positional only, not a width morph.

## Motion continuity

Sliding mode indicator, directional week reveal, visible keyboard focus, cancellation of overlapping FLIP animations, and preservation of loaded batches across density changes. CSS-only indicator honors reduced motion. Browser/build verification pending.

## Immersive navigation

Touch-only horizontal calendar swipe (48px threshold and horizontal dominance), native vertical pan preserved. Floating month selector follows visible rendered day sections during scroll, fades after 1.8s, and supports month jump and return to top. Scroll listener is passive, capture phase, frame-coalesced and cleaned up. This is a floating selector rather than a draggable scrubber. Safari and build verification pending.

## Media reveal and detail continuity

Image previews fade on actual load, expose an error state, use asynchronous decoding and a decorative skeleton. Attachment loading reserves a minimum 64px, not the actual image aspect ratio. Fullscreen image dialog and detail body reveal respect reduced motion. Context menu opening now opts into existing shared-title view transition. Full-card morph and exact image dimension reservation remain pending; build/browser not verified.

## Compact Spotify timeline

Track links use 32px artwork and a single title link, using the existing same-origin metadata cache. Consecutive standalone tagged Spotify URL memories use compact rows; mixed notes retain their text and rich block order. Editor and detail retain full embeds. Missing artwork uses a music icon. Metadata availability and build remain unverified.

## Screenshot follow-up

Tagged Spotify track records render directly as compact rows even when imported listening metadata is present in the body. This also applies to tagged rich notes containing tracks; their full content remains stored but is not shown in the timeline. Removed duplicate timeline creation links in favor of the existing global FAB. Reduced editorial row spacing. Build verification pending.

## Compact mobile header

Reduced title and calendar spacing, combined search/filter toolbar, moved period selection and reset into the existing filter dialog, removed redundant month strip (floating month navigator remains), preserved density when resetting filters. Today shortcut only appears when browsing another date. Build and device verification pending.

## Global shell density

Reduced global header padding, navigation padding and height (44px link minimum), adjusted FAB offsets and bottom content clearance. Healthy sync becomes a compact manual-sync control; pending, offline, conflict and error statuses remain visible. Reduced-motion spinner support. Build and device verification pending.

## Scroll-aware floating actions

Window scroll direction hides floating actions during downward scrolling and restores them on upward scroll, near the top, or after 700ms idle. Editing, open module explorer, keyboard focus and reduced motion keep actions accessible. Passive listener and frame/timer cleanup. Nested scroll containers, browser verification, virtualization and restoration remain pending.

## Shared navigation selection

A CSS selection surface follows the active route in the configured module order. Disabled while rearranging navigation or when no primary route matches. Reduced motion disables the transition. Build and visual alignment require verification.

## Window virtualization

Use existing TanStack Virtual dependency to virtualize day groups above 12 groups, with measured dynamic heights, three-group overscan and 28px gaps. Small lists retain normal layout. Remove manual 30-entry paging. Enable router scroll restoration. A single very large day is not virtualized internally; sticky headers and restoration after asynchronous data loading require browser validation. No build or tests run in this pass.

## Image geometry cache

Cache intrinsic image dimensions by attachment ID in a separate Dexie database, avoiding a migration of the journal database. Image load updates cached geometry; failures are nonfatal. Width/height and aspect ratio are supplied to the preview on repeat visits. Initial uncached loads and the attachment lookup placeholder still may shift; remote replacement under the same ID refreshes dimensions on load. Build and Safari validation pending.

## Dense day virtualization

Split timeline day groups into chunks of at most 24 memories. Activate virtualization even for one dense day; render header and summary only in the first chunk, using full-day totals. Existing 28px virtual gap also applies between chunks; sticky header does not persist across chunks. Build and browser verification pending.

## Stable media geometry

Resolve cached dimensions alongside local attachment metadata before mounting the viewer. Reserve the cached aspect ratio (capped at 20rem) during loading and display, avoid redundant cache writes, reject invalid cached dimensions. First-time uncached images may still shift; Safari visual validation pending.

## Dense day continuity

Virtual gaps are 4px; first chunks of subsequent days add 24px measured padding. Continuation chunks carry a compact sticky date label, without duplicating full-day counts or summaries. Overscan reduced to two chunks; keys incorporate the first memory ID. Sticky behavior is scoped to each chunk, not a single persistent overlay. Browser and build verification pending.

## Mode scroll anchor

Capture the first visible memory ID and viewport offset on scroll. On density changes, compensate the viewport before FLIP when that memory remains mounted; invalidate virtual size measurements. If the anchor is outside the rendered window, no forced jump is performed. Browser validation pending.

## Virtual anchor recovery

On density changes, invalidate measurements before restoring the anchor. If the memory is unmounted, locate its chunk and scroll to its index; compensate when it mounts. Pending recovery expires after 500ms and cancels on wheel, touch or keyboard input. Late media geometry is not locked by this recovery. Verify in browser.

## Frame-coalesced timeline geometry

Coalesce scroll, resize and ordinary renders into a single animation-frame capture. Retain visible rectangles only, batch FLIP reads before writes, cap animations at 30 visible surviving cards, cancel old animations on mode change and unmount. Skip capture during recovery or active FLIP. Late media stabilization and browser profiling remain pending.

## Bounded media settling

Extract viewport and correction math into unit-tested helpers. Observe list size during the existing 500ms mode recovery window, compensate the mounted anchor after resize when no FLIP animation is active, and cancel on user input. Root-size observation does not detect all internal redistributions; browser integration and test execution pending.

## Memory reading navigation

Memory detail exposes newer/older links using typed TanStack Router params and resets scroll and edit/delete search state. Neighbors follow the local chronological collection, not the originating timeline filters. Direct links work without navigation history. Build and browser verification pending.

## URL reading context

Timeline and detail share a validated filter selector. Cards pass a date-pinned context through typed search parameters; neighbors preserve the context and return links restore filters. If a record no longer matches, detail falls back to the full collection. Spotify-only rows remain external links. Scroll restoration on explicit return is not guaranteed. Verification pending.

## Typography contract

Preserve the PR 35 visual identity: Fraunces Variable editorial headings at 600, page titles and editorial brand at 700, Inter Variable interface. Jardim owns these tokens in shell.css independently of Girassol. Keep existing editorial tracking and sizes. Verify actual loaded fonts and computed weights on mobile before declaring visual parity.
