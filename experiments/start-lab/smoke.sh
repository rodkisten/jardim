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
echo 'PASS Start RSC HTML in workerd'
pnpm exec wrangler deploy --dry-run --outdir "$tmp/deploy"
