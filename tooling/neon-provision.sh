#!/usr/bin/env bash
set -euo pipefail
# Never pass connection strings or passwords as command arguments.
# libpq does not expand a URI supplied through PGDATABASE.
# Parse once and supply discrete connection fields through the environment.
export PGCONNECT_TIMEOUT=15
provision_env="$(node --input-type=module - <<'JS'
function fail(code) {
  console.error("::error::NEON_PROVISION_PREFLIGHT_" + code);
  process.exit(1);
}

function readUrl(value, label, expectedRole) {
  if (!value) fail(label + "_MISSING");
  let url;
  try {
    url = new URL(value);
  } catch {
    fail(label + "_INVALID_URL");
  }
  if (!["postgres:", "postgresql:"].includes(url.protocol)) {
    fail(label + "_PROTOCOL");
  }
  if (!url.hostname.endsWith(".neon.tech")) fail(label + "_HOST");
  if (url.pathname !== "/jardim_insights") fail(label + "_DATABASE");
  if (!url.password) fail(label + "_PASSWORD_MISSING");

  let role;
  let password;
  try {
    role = decodeURIComponent(url.username);
    password = decodeURIComponent(url.password);
  } catch {
    fail(label + "_INVALID_ENCODING");
  }
  if (role !== expectedRole) fail(label + "_ROLE");
  if (!password || /[\x00-\x1f\x7f]/.test(password)) {
    fail(label + "_PASSWORD_INVALID");
  }
  const sslmode = url.searchParams.get("sslmode");
  const channelBinding = url.searchParams.get("channel_binding");
  return {
    host: url.hostname,
    endpoint: url.hostname.replace("-pooler.", "."),
    port: url.port || "5432",
    role,
    password,
    database: "jardim_insights",
    sslmode: ["verify-ca", "verify-full"].includes(sslmode)
      ? sslmode
      : "require",
    channelBinding: channelBinding === "require" ? "require" : "prefer",
  };
}

const admin = readUrl(
  process.env.NEON_ADMIN_DATABASE_URL,
  "ADMIN",
  "jardim_insights_owner",
);
const runtime = readUrl(
  process.env.NEON_DATABASE_URL,
  "RUNTIME",
  "jardim_sync_app",
);
if (admin.endpoint !== runtime.endpoint) fail("ENDPOINT_MISMATCH");
if (process.env.JARDIM_ROTATE_PASSWORD === "true") {
  // Neon expects plaintext, and may reject insecure values at COMMIT.
  if (/^SCRAM-SHA-256\$|^md5[0-9a-f]{32}$/i.test(runtime.password)) {
    fail("RUNTIME_PASSWORD_HASH_UNSUPPORTED");
  }
  if (
    runtime.password.length < 16 ||
    !/[a-z]/.test(runtime.password) ||
    !/[A-Z]/.test(runtime.password) ||
    !/[0-9]/.test(runtime.password) ||
    !/[^a-zA-Z0-9]/.test(runtime.password)
  ) {
    fail("RUNTIME_PASSWORD_POLICY");
  }
  console.error("PASS: rotation password policy");
}
console.error("PASS: Neon provisioning URL preflight");
process.stdout.write([
  admin.host,
  admin.port,
  admin.role,
  admin.password,
  admin.database,
  admin.sslmode,
  admin.channelBinding,
  runtime.password,
].join("\n"));
JS
)"
mapfile -t connection_fields <<< "$provision_env"
unset provision_env
if [[ "${#connection_fields[@]}" != 8 ]]; then
  echo "::error::NEON_PROVISION_PREFLIGHT_LIBPQ_FIELDS"
  exit 1
fi
export PGHOST="${connection_fields[0]}"
export PGPORT="${connection_fields[1]}"
export PGUSER="${connection_fields[2]}"
export PGPASSWORD="${connection_fields[3]}"
export PGDATABASE="${connection_fields[4]}"
export PGSSLMODE="${connection_fields[5]}"
export PGCHANNELBINDING="${connection_fields[6]}"
export JARDIM_RUNTIME_PASSWORD="${connection_fields[7]}"
unset connection_fields

mask_secret() {
  local value="$1"
  # Escape workflow-command percent characters before masking.
  value="${value//%/%25}"
  printf '::add-mask::%s\n' "$value"
}
mask_secret "$PGPASSWORD"
mask_secret "$JARDIM_RUNTIME_PASSWORD"
echo "PASS: discrete libpq connection environment"
# Keep database diagnostics private; emit only fixed categories and SQLSTATE.
umask 077
log="$(mktemp)"
trap 'rm -f "$log"' EXIT
export LC_ALL=C

report_psql_failure() {
  local stage="$1"
  local code category phase
  code="$(awk 'match($0, /(ERROR|FATAL):[[:space:]]+[A-Z0-9]{5}:/) {value=substr($0,RSTART,RLENGTH); sub(/^(ERROR|FATAL):[[:space:]]+/, "", value); print substr(value,1,5); exit}' "$log")"
  code="${code:-unavailable}"
  category="unclassified"
  phase="$(awk '/^NEON_PHASE_(MIGRATIONS|ROLE_CHECK|PASSWORD|GRANT|COMMIT)$/ {value=$0} END {print value}' "$log")"
  phase="${phase:-unavailable}"
  if grep -Eqi 'insecure password|password (is )?too weak|password complexity|password policy' "$log"; then
    category="password_policy_rejected"
  elif grep -Eqi 'only supports being given plaintext passwords|pre-hashed|hashed passwords? (are|is) not supported' "$log"; then
    category="password_hash_unsupported"
  elif grep -Eqi 'has an expired password|password has expired' "$log"; then
    category="password_expired"
  elif grep -Eqi 'SendDeltasToControlPlane|Received HTTP code [0-9]+ from control plane' "$log"; then
    category="neon_control_plane_rejected"
  elif grep -Eqi 'password authentication failed|invalid password|password does not match' "$log"; then
    category="password_rejected"
  elif grep -Eqi 'no password supplied|password is required|missing password' "$log"; then
    category="password_missing"
  elif grep -Eqi 'unexpected administrative identity' "$log"; then
    category="identity_mismatch"
  elif grep -Eqi 'could not translate|name or service not known|name resolution' "$log"; then
    category="dns"
  elif grep -Eqi 'SSL|TLS|certificate|channel binding' "$log"; then
    category="tls"
  elif grep -Eqi 'connection refused|timed out|timeout|network is unreachable|could not connect|no such file or directory|failed: connection' "$log"; then
    category="network"
  elif grep -Eqi 'invalid URI|invalid connection option|invalid percent|invalid connection string' "$log"; then
    category="connection_url"
  elif grep -Eqi '(database|role).*does not exist' "$log"; then
    category="database_or_role"
  elif grep -Eqi 'permission denied|must be owner|insufficient privilege' "$log"; then
    category="authorization"
  elif grep -Eqi 'psql: command not found|psql: not found' "$log"; then
    category="tool_unavailable"
  fi
  printf '::error::NEON_PROVISION_%s SQLSTATE=%s category=%s phase=%s\n' "$stage" "$code" "$category" "$phase"
}

if ! psql -X -w -q -v ON_ERROR_STOP=1 -v VERBOSITY=verbose >"$log" 2>&1 <<'SQL'
DO $$
BEGIN
  IF current_database() <> 'jardim_insights'
     OR current_user <> 'jardim_insights_owner' THEN
    RAISE EXCEPTION 'unexpected administrative identity';
  END IF;
END $$;
SQL
then
  report_psql_failure ADMIN_CONNECTION
  exit 1
fi
echo "PASS: Neon administrative identity"
# Reconcile the final schema in one transaction, with a transaction lock.
export JARDIM_ROTATE_PASSWORD="${JARDIM_ROTATE_PASSWORD:-false}"
case "$JARDIM_ROTATE_PASSWORD" in
  true|false) ;;
  *) exit 1 ;;
esac
{
  printf '%s\n' 'BEGIN;' "SELECT pg_advisory_xact_lock(hashtext('jardim-neon-provision'));"
  printf '%s\n' '\echo NEON_PHASE_MIGRATIONS'
  for migration in 001_sync_records 002_runtime_role 003_sync_gateway 004_sync_receipts 007_life 008_life_geo; do
    sed -E '/^[[:space:]]*(BEGIN|COMMIT);[[:space:]]*$/d' "infra/neon/$migration.sql"
    printf '\n'
  done
  cat <<'SQL'
\echo NEON_PHASE_ROLE_CHECK
SELECT NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='jardim_sync_app') AS new_login \gset
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='jardim_sync_app') THEN
    CREATE ROLE jardim_sync_app LOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS NOREPLICATION;
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_roles WHERE rolname IN ('jardim_sync_app','jardim_sync_runtime')
    AND (rolsuper OR rolbypassrls OR rolcreatedb OR rolcreaterole OR rolreplication)
  ) THEN
    RAISE EXCEPTION 'unsafe existing role';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_roles r
    WHERE r.rolname NOT IN ('jardim_sync_app','jardim_sync_runtime')
      AND (pg_has_role('jardim_sync_app',r.oid,'MEMBER')
        OR pg_has_role('jardim_sync_runtime',r.oid,'MEMBER'))
  ) THEN
    RAISE EXCEPTION 'unexpected inherited role';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_roles
    WHERE (rolname='jardim_sync_app' AND (NOT rolcanlogin OR NOT rolinherit))
       OR (rolname='jardim_sync_runtime' AND rolcanlogin)
  ) THEN
    RAISE EXCEPTION 'unexpected role login attributes';
  END IF;
END $$;
\getenv rotate_password JARDIM_ROTATE_PASSWORD
SELECT :'rotate_password'::boolean OR :'new_login'::boolean AS set_password \gset
\if :set_password
\echo NEON_PHASE_PASSWORD
\getenv runtime_password JARDIM_RUNTIME_PASSWORD
SELECT format('ALTER ROLE jardim_sync_app PASSWORD %L', :'runtime_password') \gexec
\endif
\echo NEON_PHASE_GRANT
GRANT jardim_sync_runtime TO jardim_sync_app;
\echo NEON_PHASE_COMMIT
COMMIT;
SQL
} | psql -X -w -q -v ON_ERROR_STOP=1 -v VERBOSITY=verbose >"$log" 2>&1 || {
  report_psql_failure ATOMIC_RECONCILIATION
  exit 1
}
echo "PASS: restricted login reconciled"
