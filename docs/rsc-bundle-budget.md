# Worker bundle budget

Baseline observed on the VPS: Wrangler gzip 10745.97 KiB, above the 10 MiB paid Worker budget. Dry-run alone is not a deploy guarantee.

The Vite build emits bundle-attribution.json per output environment and logs the largest package contributors. Rendered module sizes are attribution estimates, not compressed upload sizes. Wrangler remains the authoritative measurement for this check.

The smoke script reports the budget violation without blocking existing migration checks by default. Set RSC_STRICT_BUDGET=1 to enforce the 10 MiB ceiling. Enable strict CI after the baseline is reduced. Inspect the SSR and RSC reports before introducing client-only boundaries; lazy imports alone do not remove modules from the Worker upload.

The shared route factory retains browser page imports even when Start supplies SSR overrides or sets ssr:false. The Start-only build transform prunes these imports in the SSR environment while retaining route metadata, validators and the original SPA/client graph. Server execution of a pruned loader fails explicitly. The four SSR overrides remain mandatory. This experimental transform is scoped to three route modules; verify route smoke and browser navigation before promotion. The previous island-only change did not reduce upload size.
