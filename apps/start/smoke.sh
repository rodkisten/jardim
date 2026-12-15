#!/usr/bin/env bash
set -euo pipefail
tmp=$(mktemp -d)
pnpm exec vite preview --host 127.0.0.1 --port 4180 --strictPort >"$tmp/worker.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true; cat "$tmp/worker.log"; rm -rf "$tmp"' EXIT
for i in $(seq 1 60); do
  if curl -fsS http://127.0.0.1:4180/ -o "$tmp/html"; then break; fi
  sleep 1
done
grep -q 'Alexandria via TanStack Start' "$tmp/html"
grep -q 'Interações:' "$tmp/html"
grep -q '<strong>sintética</strong>' "$tmp/html"
grep -q 'jardim-table-scroll' "$tmp/html"
grep -q 'data-garden-part="garden"' "$tmp/html"
if grep -q '<script>alert(' "$tmp/html"; then exit 1; fi
if grep -q 'href="javascript:' "$tmp/html"; then exit 1; fi
grep -q 'O jardim do Rod' "$tmp/html"
grep -q 'rel="stylesheet"' "$tmp/html"
for type in metric progress callout counter timeline; do
  grep -q "data-garden-type=\"$type\"" "$tmp/html"
done
echo 'PASS shared Garden Markdown core and sanitized HTML'
curl -fsS http://127.0.0.1:4180/alexandria -o "$tmp/alexandria"
grep -q 'Alexandria via TanStack Start' "$tmp/alexandria"
curl -fsS http://127.0.0.1:4180/studio -o "$tmp/studio"
grep -q 'Integração ainda pendente' "$tmp/studio"
grep -q 'data-liquid-navigation' "$tmp/html"
echo 'PASS application routes and liquid navigation'
curl -fsS http://127.0.0.1:4180/reading/arquitetura -o "$tmp/reading"
grep -q 'Arquitetura que floresce' "$tmp/reading"
echo 'PASS editorial reading route'
curl -fsS http://127.0.0.1:4180/original -o "$tmp/original"
grep -q 'aria-busy="true"' "$tmp/original"
echo "PASS original shell route SSR fallback"
pnpm exec wrangler deploy --dry-run --outdir "$tmp/deploy"
