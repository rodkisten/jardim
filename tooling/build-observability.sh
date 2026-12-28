#!/usr/bin/env bash
set -Eeuo pipefail

: "${RUNNER_TEMP:?RUNNER_TEMP is required}"
report="$RUNNER_TEMP/jardim-build-observability"
log="$(mktemp "$RUNNER_TEMP/jardim-build.XXXXXX")"
trap 'rm -f "$log"' EXIT
rm -f "$report"

set +e
pnpm build 2>&1 | tee "$log"
results=("${PIPESTATUS[@]}")
set -e

if [[ "${results[0]}" != 0 ]]; then
  exit "${results[0]}"
fi
if [[ "${results[1]}" != 0 ]]; then
  exit "${results[1]}"
fi

if grep -aEq '\[sentry-vite-plugin\].*(Error:|Source map upload failed)' "$log"; then
  echo "vite_upload=reported_failure" > "$report"
else
  echo "vite_upload=no_error_reported" > "$report"
fi
if grep -aFq '[SOURCEMAP_BROKEN]' "$log"; then
  echo "rsc_mappings=warning" >> "$report"
else
  echo "rsc_mappings=no_warning_reported" >> "$report"
fi
