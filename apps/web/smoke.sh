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
  if [ "$route" = / ]; then
    grep -q 'O jardim do Rod' "$tmp/html"
    grep -q 'Todas as minhas eras florescem aqui' "$tmp/html"
  fi
  case "$route" in
    /timeline)
      grep -q "Linha do tempo" "$tmp/html"
      ;;
    /faith)
      grep -q "Fé e contemplação" "$tmp/html"
      ;;
    /acervo)
      grep -q "Cultura e descobertas" "$tmp/html"
      ;;
  esac
  grep -Eq '<script[^>]*type="module"' "$tmp/html"
done
echo 'PASS route documents and server-rendered home editorial surface'
pnpm exec wrangler deploy --dry-run --outdir "$tmp/deploy" 2>&1 | tee "$tmp/upload.log"
node check-upload-budget.mjs "$tmp/upload.log"
