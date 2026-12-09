# Operation Invisible String

Mobile-first UX audit based on December 8 screenshots.

## P0: reliability

- Investigate pending cloud mutation and preserve drafts; never clear local data to hide errors.
- Diagnose blank editor and media placeholders independently of styling.
- Verify Safari keyboard, focus, safe areas and save/retry flows.

## P1: composer

- Content-first Tiptap editor, compact contextual toolbar, adaptive minimum height, optional note title hidden until requested.
- Consolidate attachment, snippet and media insertion; slash commands and plus menu.
- One draft/sync indicator, non-overlapping publish action, keyboard-safe layout.

## P1: settings

- Replace organization mega-page with routed categories: appearance, personalization, editor, integrations, data/sync, storage, privacy, advanced.
- Move cultural import to integrations/data, cache dashboard to storage; preserve existing settings and deep links.
- Searchable settings, consistent rows and accessible controls.

## P2: home

- Reduce duplicate navigation and repeated headings, prioritize today's memories, compact previews and progressive disclosure.
- Shared theme tokens across surfaces; remove hard-coded yellow accents, preserve user-selected theme.
- Standardize spacing, typography, cards, empty/loading/error states and safe-area navigation.

## Acceptance

- iPhone-first screenshots at 390px and 430px; no horizontal overflow or obscured actions.
- No regressions in typing latency, draft persistence or sync.
- Verify real media loading, import progress and offline behavior.
- VPS typecheck, formatting and targeted tests before deployment.
