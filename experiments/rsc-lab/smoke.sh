#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
tmp=$(mktemp -d)
pnpm exec vite preview --host 127.0.0.1 --port 4179 --strictPort >"$tmp/worker.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true; cat "$tmp/worker.log"; rm -rf "$tmp"' EXIT
base=http://127.0.0.1:4179
for i in $(seq 1 60); do
  if curl -fsS "$base/" -o "$tmp/html"; then break; fi
  sleep 1
done
curl -fsS -D "$tmp/html.headers" "$base/" -o "$tmp/html"
grep -qi 'content-type: text/html' "$tmp/html.headers"
grep -qi 'cache-control: private, no-store' "$tmp/html.headers"
grep -q 'Alexandria experimental' "$tmp/html"
grep -q 'Interações:' "$tmp/html"
echo 'PASS SSR HTML and client island markup'
curl -fsS -D "$tmp/flight.headers" "$base/_.rsc" -o "$tmp/flight"
grep -qi 'content-type: text/x-component' "$tmp/flight.headers"
grep -qi 'cache-control: private, no-store' "$tmp/flight.headers"
grep -q 'Alexandria experimental' "$tmp/flight"
echo 'PASS React Flight payload'
test "$(curl -s -o /dev/null -w '%{http_code}' -X POST "$base/")" = 405
test "$(curl -s -o /dev/null -w '%{http_code}' "$base/missing")" = 404
echo 'PASS method and route guards'
wc -c "$tmp/html" "$tmp/flight"
curl -fsS "$base/?reading=jardim" -o "$tmp/jardim.html"
grep -q 'Jardim experimental' "$tmp/jardim.html"
curl -fsS "$base/_.rsc?reading=jardim" -o "$tmp/jardim.flight"
grep -q 'Jardim experimental' "$tmp/jardim.flight"
test "$(curl -s -o /dev/null -w '%{http_code}' "$base/_.rsc?reading=invalid")" = 404
echo 'PASS reading selection and invalid reading guard'
echo '━━━ RSC HTTP BENCHMARK ━━━'
node benchmark.mjs | tee benchmark-results.json
