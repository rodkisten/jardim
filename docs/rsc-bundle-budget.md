# Worker bundle budget

Baseline observed on the VPS: Wrangler gzip 10745.97 KiB, above the 10 MiB paid Worker budget. Dry-run alone is not a deploy guarantee.

The Vite build emits bundle-attribution.json per output environment and logs the largest package contributors. Rendered module sizes are attribution estimates, not compressed upload sizes. Wrangler remains the authoritative measurement for this check.

VPS validation at 8e8789e1: 738.75 KiB gzip, 3347.54 KiB raw upload; typecheck, build and route smoke passed. The smoke script now enforces a 2 MiB internal gzip budget, leaving headroom for future RSC features. Browser navigation and interactive feature validation remain outstanding. Inspect the SSR and RSC reports before introducing client-only boundaries; lazy imports alone do not remove modules from the Worker upload.

The shared route factory retains browser page imports even when Start supplies SSR overrides or sets ssr:false. The Start-only build transform prunes these imports in the SSR environment while retaining route metadata, validators and the original SPA/client graph. Server execution of a pruned loader fails explicitly. The four SSR overrides remain mandatory. This experimental TypeScript AST transform is scoped to three route modules; verify route smoke and browser navigation before promotion. The previous island-only change did not reduce upload size.
