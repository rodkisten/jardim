# Jardim migration: actual application

The Start lab is a compatibility harness, not a replacement product. Reuse actual app components and route contracts. The first shared surface is HomeHeroSurface, used by both the SPA and the RSC home. Keep browser-only weather and navigation actions in the existing SPA adapter.

## Migration gates

- Extract browser-neutral presentation from existing features, not parallel copies.
- Preserve journalRoutes, cultureRoutes and systemRoutes paths and search contracts.
- Move browser bootstrap out of module evaluation (router, preview detection, telemetry).
- Per-request query clients; Dexie and sync remain client-side.
- Never connect the public workers.dev lab to private production data. Authenticated isolated preview required before real data.
- Keep the existing CSS until equivalent Tailwind behavior is verified.
- Existing SPA typecheck and build plus Start gates before merging.
- Next: real navigation preferences, home panels, timeline, diary, then editor/studio and faith/acervo.
