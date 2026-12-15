#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
echo '━━━ RSC DEPENDENCIES ━━━'
pnpm install --no-frozen-lockfile
echo '━━━ RSC TYPECHECK ━━━'
pnpm run typecheck
echo '━━━ RSC BUILD ━━━'
pnpm run build
test -d dist/rsc
echo 'PASS RSC compile gates'
