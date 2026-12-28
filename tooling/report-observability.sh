#!/usr/bin/env bash
set -Eeuo pipefail

: "${GITHUB_STEP_SUMMARY:?GITHUB_STEP_SUMMARY is required}"
: "${RUNNER_TEMP:?RUNNER_TEMP is required}"

report="$RUNNER_TEMP/jardim-build-observability"
vite="unknown"
mappings="unknown"

if [[ "${BUILD_OUTCOME:-}" == success && -f "$report" ]]; then
  if grep -Fxq 'vite_upload=reported_failure' "$report"; then
    vite="reported_failure"
  elif grep -Fxq 'vite_upload=no_error_reported' "$report"; then
    vite="no_error_reported"
  fi
  if grep -Fxq 'rsc_mappings=warning' "$report"; then
    mappings="warning"
  elif grep -Fxq 'rsc_mappings=no_warning_reported' "$report"; then
    mappings="no_warning_reported"
  fi
fi

status="DEGRADED"
if [[ "${PREFLIGHT_OUTCOME:-}" == success &&
      "${BUILD_OUTCOME:-}" == success &&
      "${UPLOAD_OUTCOME:-}" == success &&
      "${AUDIT_OUTCOME:-}" == success &&
      "$vite" == no_error_reported &&
      "$mappings" == no_warning_reported ]]; then
  status="WORKER_VERIFIED (frontend not independently audited)"
else
  echo "::warning::Jardim release observability is degraded; see job summary"
fi

{
  echo "### Observability: $status"
  echo
  echo "| Check | Outcome |"
  echo "| --- | --- |"
  echo "| Rustrak preflight | ${PREFLIGHT_OUTCOME:-unknown} |"
  echo "| Application build | ${BUILD_OUTCOME:-unknown} |"
  echo "| Vite upload logs | $vite |"
  echo "| Mapping warnings | $mappings |"
  echo "| Worker upload | ${UPLOAD_OUTCOME:-unknown} |"
  echo "| Worker Debug ID audit | ${AUDIT_OUTCOME:-unknown} |"
  echo
  echo "Deployment status is independent of observability."
  echo "No reported Vite error is not proof of remote artifact ingestion."
} >> "$GITHUB_STEP_SUMMARY"
