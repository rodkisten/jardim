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
for route in / /timeline /diary /capsules /faith /acervo /studio /settings /search /astro /herbarium /mood /insights /inbox /activity /vault /lab; do
  curl -fsS "http://127.0.0.1:4180$route" -o "$tmp/html"
  grep -q 'aria-busy="true"' "$tmp/html"
  grep -Eq '<script[^>]*type="module"' "$tmp/html"
done
echo 'PASS original route document and client shell fallback'
pnpm exec wrangler deploy --dry-run --outdir "$tmp/deploy"
