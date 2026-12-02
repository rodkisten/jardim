# Operação Pétalas

## 01 — Reader

Independent Dexie preferences, validated font/size/leading/paper, Radix popover, typed URL focus/settings, editorial headings retained. Focus hides related extras, not the global shell. Browser and build validation pending. Hashtag indexing and gestures are next.

## 02 — Hashtags

Derived Unicode hashtags from title/body and existing single-token tags, exact normalized search, Radix popovers, 500ms pointer hold with movement cancellation. No stored memory mutation. Repeated same-tag triggers share URL state and need instance disambiguation; legacy multiword tags and rich mark boundaries require follow-up. Build and mobile gesture validation pending.

## 03 — Shared hashtag index

Memoize a tag-to-memory index per collection, use it for all reader triggers, and distinguish repeated triggers with React useId in URL state. Instance identifiers are mount-scoped, not durable deep links. Add normalization and URL-fragment regression tests. Editor integration and legacy multiword compatibility remain pending.
