# Operação Pétalas

## 01 — Reader

Independent Dexie preferences, validated font/size/leading/paper, Radix popover, typed URL focus/settings, editorial headings retained. Focus hides related extras, not the global shell. Browser and build validation pending. Hashtag indexing and gestures are next.

## 02 — Hashtags

Derived Unicode hashtags from title/body and existing single-token tags, exact normalized search, Radix popovers, 500ms pointer hold with movement cancellation. No stored memory mutation. Repeated same-tag triggers share URL state and need instance disambiguation; legacy multiword tags and rich mark boundaries require follow-up. Build and mobile gesture validation pending.

## 03 — Shared hashtag index

Memoize a tag-to-memory index per collection, use it for all reader triggers, and distinguish repeated triggers with React useId in URL state. Instance identifiers are mount-scoped, not durable deep links. Add normalization and URL-fragment regression tests. Editor integration and legacy multiword compatibility remain pending.

## 03 · Reactive hashtag suggestions

Uses persisted Dexie memories as the only source of truth via useMemories/liveQuery. Tag field and Tiptap visual editor suggest existing normalized hashtags sorted by prefix, occurrence count and recency. Arrow keys, Enter/Tab and Escape work with editor suggestions; popover excludes code and link marks. No schema migration or alteration of existing memories. Tests cover Unicode, URI fragments, ranking, deduplication and cursor boundaries. CodeMirror integration, user-facing mobile validation and durable independent search materialization remain future work.

## 04 · Constelação

Search view is URL-driven. The bounded SVG graph displays up to 12 themes, with edges weighted by shared memories. Accessible theme buttons and related-theme rows navigate exact tag filters. Search results remain unbounded by the graph cap. No new dependencies or persisted schema. Mobile visual validation pending.
