#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
echo '━━━ RSC DEPENDENCIES ━━━'
pnpm --ignore-workspace install --no-frozen-lockfile
echo '━━━ RSC TYPECHECK ━━━'
pnpm --ignore-workspace run typecheck
echo '━━━ RSC BUILD ━━━'
pnpm --ignore-workspace run build
test -d dist/rsc
echo 'PASS RSC compile gates'
