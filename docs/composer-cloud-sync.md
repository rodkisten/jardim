# Composer cloud synchronization

## Rollout

Apply migration `infra/neon/005_composer_drafts.sql` before enabling draft writes. The existing authenticated gateway, owner isolation, compare-and-swap revisions and mutation receipts remain unchanged. This foundation does not activate automatic draft uploads. The explicit staging helper now uploads immutable media before enqueueing the manifest; it remains disconnected from the editor until recovery and publication lifecycle are verified.

## Protocol requirements

- Save locally first; schedule cloud work separately from the typing path.
- Preserve the local generation and server revision independently. Never overwrite divergent local edits or resurrect a published draft.
- Coalesce unsent edits only; do not modify an already attempted mutation ID. Retry with the original payload until acknowledged.
- Store binary attachments separately from the JSON envelope, with stable IDs and authenticated retrieval. Commit the manifest only after uploads succeed. Do not silently omit attachments.
- The current gateway limits mutation envelopes to 64 KiB. Larger documents need a separate bounded transport before enabling automatic uploads.
- Restore a complete snapshot atomically in Dexie; retain local recovery data on conflict or offline failure.
- Publication must invalidate the cloud draft with a revision-checked tombstone; a stale tab must not resurrect it.

## Verification gates

Test concurrent devices, offline edits, lost acknowledgements, attachment upload failures, publication recovery, oversized documents, and iOS page lifecycle. Do not enable the composer sync cycle until these gates pass.
