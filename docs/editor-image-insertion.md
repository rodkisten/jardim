# Editor image insertion 2.0

Original supported files up to 12 MB are staged synchronously with stable attachment IDs, inserted in the selected note before optimization, and persisted via the existing Dexie queue. Image optimization runs serially, preserves IDs and original blobs, and does not resurrect removed attachments. Publishing and manual recompression wait for pending jobs. The media node displays optimization status and supports downloading originals and duplicating references. Restored drafts clear transient optimization status; original files remain usable. Current limits: five attachments, supported MIME types, 12 MB per input (larger inputs previously could be compressed before validation; follow-up needed). Markdown conversion and mobile clipboard/browser validation remain pending. No lint or format run.

## Visual sizing

Selected image nodes expose a pointer-captured touch resize handle. The gesture previews width locally and snaps to the existing small/medium/full persisted sizes on release; cancellation restores the stored size. Keyboard users retain the three accessible size buttons. Continuous persisted widths and browser validation are still pending.

## Responsive free width

Optional widthPercent (20–100) is persisted in rich nodes and Markdown markers. Legacy sizes remain unchanged; choosing a preset clears custom width. Both reader and timeline honor custom width. Pointer gestures and a keyboard-accessible range control update the same attribute. Browser and CI verification pending.

## Contextual controls

Selected media nodes expose a sticky contextual alignment toolbar, caption focus and full-width reset. Preset controls and empty caption inputs are hidden when not selected. Existing menu remains available. Browser selection, keyboard and mobile layout validation pending.

## Replacement

Image replacement uses the same attachment ID and validates the optimized file before replacing the previous attachment. The new original is retained in the draft, and all blocks referencing that ID update together. Input limit 24 MB; optimized result must meet existing attachment limits. Failed validation leaves the previous attachment untouched. Browser tests pending.

## Large originals and recovery

Initial image staging now accepts supported images up to 24 MB; other attachments retain 12 MB. The publication guard rejects oversized or unsupported optimized blobs, preserving the draft for retry or replacement. Persisted optimizing flags resume serial optimization when a draft is restored. Failed optimization retains the original and clears the transient flag; manual recompression remains available. Published original retention and cross-tab concurrency are not yet implemented. Tests and browser verification pending.

## Published originals (local device)

GardenDB.plant validates optional originals up to 24 MB and materializes them alongside the optimized attachment in the same transaction as the memory and outbox. Existing IndexedDB rows remain compatible (no index change). Attachment downloads prefer the retained local original; remote or legacy attachments are labeled as file downloads, not originals. Originals are local-only; remote transport, backup/export, deletion lifecycle and cross-device restoration require separate verification. No tests executed.

## Job lifecycle guard

Mounted-state checks prevent completed compression jobs from changing a disposed editor snapshot. Manual recompression additionally checks attachment identity before replacement. Pending flags remain persisted for recovery on remount. This is a lifecycle guard, not a cross-tab compare-and-swap protocol; queued draft writes and React Strict Mode remounts still require dedicated tests and stronger generation fencing.

## Draft revision fencing

Each successful draft write generates a UUID revision. The expected revision is checked in the same Dexie transaction before any attachment mutation. The editor serializes writes and advances its revision only after commit; a conflict stops subsequent writes and surfaces an error without discarding the in-memory snapshot. Publication refuses known revision conflicts and cleanup checks the expected revision. Publication spans two databases, so a race between plant and cleanup can still leave a published memory and a conflicting draft; atomic cross-database publication and conflict export/recovery UI remain pending. Legacy rows without revision are supported on first save. Tests pending.

## Conflict recovery export

Conflicting drafts expose an explicit recovery panel, disable publication and futile save retries, and export versioned JSON containing rich notes, metadata, optimized blobs and originals encoded in base64. Reload requires explicit confirmation; download initiation is not proof of persistence. Import is not yet implemented. Large exports may consume substantial memory on mobile. No browser tests executed.
