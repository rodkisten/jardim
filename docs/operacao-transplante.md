# Operação Transplante

## 01 — Automatic staging

After a complete remote pull and hydration, the consent-enabled foreground sync cycle stages new astro profiles and oracle prompts. Existing remote records and queued mutations are never overwritten by staging. Consent is checked between collections and rows. Existing local data is preserved. Other domains and production credentials remain pending.

## 02 — Celestial library

Consent-enabled foreground sync stages immutable celestial readings and imports validated remote readings. Divergent records and locally removed acknowledged readings are preserved; deletion propagation and explicit conflict resolution remain pending. Oversized records are skipped without blocking other uploads.

## 03 — Originals in R2

The existing D1 diary/revisions and R2 optimized media pipelines remain the canonical sync transport. The Worker now accepts authenticated immutable originals at `/v2/media/:id/original`, using R2 keys `original/:id`. Originals have a 24 MiB limit, image-only validation, no SVG, and download-only responses. Local Dexie v6 tracks independent `originalUploaded` receipts; synchronization uploads unconfirmed originals and retries after interruptions before sending memory operations. The original media is never removed from the device. Browser-to-browser restoration and cloud inventory proofs are subsequent tasks, not yet complete.
