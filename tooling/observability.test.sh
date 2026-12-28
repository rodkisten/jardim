#!/usr/bin/env bash
set -Eeuo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
temp="$(mktemp -d)"
trap 'rm -rf "$temp"' EXIT
export RUNNER_TEMP="$temp"
export GITHUB_STEP_SUMMARY="$temp/summary"
export PATH="$temp:$PATH"

cat > "$temp/pnpm" <<'PNPM'
#!/usr/bin/env bash
printf '%s\n' "${FAKE_BUILD_LOG:-}"
exit "${FAKE_BUILD_EXIT:-0}"
PNPM
chmod +x "$temp/pnpm"

export FAKE_BUILD_LOG='[sentry-vite-plugin] Error: HTTP 530
[plugin rsc:inject-async-local-storage] [SOURCEMAP_BROKEN]'

bash "$root/tooling/build-observability.sh"
grep -Fxq 'vite_upload=reported_failure' "$temp/jardim-build-observability"
grep -Fxq 'rsc_mappings=warning' "$temp/jardim-build-observability"

export PREFLIGHT_OUTCOME=success BUILD_OUTCOME=success
export UPLOAD_OUTCOME=failure AUDIT_OUTCOME=skipped
bash "$root/tooling/report-observability.sh"
grep -Fq 'Observability: DEGRADED' "$GITHUB_STEP_SUMMARY"
grep -Fq '| Worker upload | failure |' "$GITHUB_STEP_SUMMARY"

export FAKE_BUILD_LOG='Build finished'
bash "$root/tooling/build-observability.sh"
grep -Fxq 'vite_upload=no_error_reported' "$temp/jardim-build-observability"
grep -Fxq 'rsc_mappings=no_warning_reported' "$temp/jardim-build-observability"

export UPLOAD_OUTCOME=success AUDIT_OUTCOME=success
bash "$root/tooling/report-observability.sh"
grep -Fq 'WORKER_VERIFIED (frontend not independently audited)' "$GITHUB_STEP_SUMMARY"

export FAKE_BUILD_EXIT=42
result=0
bash "$root/tooling/build-observability.sh" || result=$?
[[ "$result" == 42 ]]
[[ ! -f "$temp/jardim-build-observability" ]]

echo "PASS: failed upload, mapping warnings, verified Worker, build exit propagation"
