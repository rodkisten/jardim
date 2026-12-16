# Worker bundle budget

Baseline observed on the VPS: Wrangler gzip 10745.97 KiB, above the 10 MiB paid Worker budget. Dry-run alone is not a deploy guarantee.

The Vite build emits bundle-attribution.json per output environment and logs the largest package contributors. Rendered module sizes are attribution estimates, not compressed upload sizes. Wrangler remains the authoritative measurement for this check.

The smoke script reports the budget violation without blocking existing migration checks by default. Set RSC_STRICT_BUDGET=1 to enforce the 10 MiB ceiling. Enable strict CI after the baseline is reduced. Inspect the SSR and RSC reports before introducing client-only boundaries; lazy imports alone do not remove modules from the Worker upload.

No dependencies have been removed yet.
