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
