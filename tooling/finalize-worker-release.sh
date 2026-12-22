#!/usr/bin/env bash
set -Eeuo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
STAGE="${1:-$ROOT/dist/worker-release}"

cd "$STAGE"

test -s SHA256SUMS
test -s worker.js
test -s worker.js.map

AUDIT="$(dirname "$PWD")/worker-release-audit"

mkdir -p "$AUDIT"

echo "=== ORIGINAL ARTIFACT INTEGRITY ==="

sha256sum -c SHA256SUMS

cp SHA256SUMS "$AUDIT/SHA256SUMS.rustrak"

grep -Ev '\.map$' SHA256SUMS \
  > "$AUDIT/SHA256SUMS.executable"

test -s "$AUDIT/SHA256SUMS.executable"

echo "=== ORIGINAL DEBUG ID ==="

DEBUG_ID="$(
  node --input-type=module <<'JS'
import { readFileSync } from "node:fs";

const map = JSON.parse(
  readFileSync("worker.js.map", "utf8"),
);

const id = map.debug_id || map.debugId;

if (!id) {
  throw new Error("Missing Worker Debug ID");
}

const worker = readFileSync(
  "worker.js",
  "utf8",
);

if (!worker.includes(id)) {
  throw new Error("Worker Debug ID mismatch");
}

console.log(id);
JS
)"

echo "DEBUG ID: $DEBUG_ID"

echo "=== OPTIMIZE SOURCEMAPS ==="

node "$ROOT/tooling/optimize-worker-sourcemaps.mjs" \
  "$PWD"

echo "=== EXECUTABLE INTEGRITY ==="

sha256sum -c "$AUDIT/SHA256SUMS.executable"

echo "=== OPTIMIZED DEBUG ID ==="

node --input-type=module - "$DEBUG_ID" <<'JS'
import { readFileSync } from "node:fs";

const expected = process.argv[2];

const map = JSON.parse(
  readFileSync("worker.js.map", "utf8"),
);

const actual = map.debug_id || map.debugId;

if (actual !== expected) {
  throw new Error("Debug ID changed");
}

if (!readFileSync("worker.js", "utf8").includes(actual)) {
  throw new Error("Worker Debug ID mismatch");
}

console.log("PASS: Debug ID preserved");
JS

echo "=== FINAL CHECKSUM MANIFEST ==="

python3 - "$AUDIT/SHA256SUMS.rustrak" <<'PY'
from pathlib import Path
import hashlib
import sys

manifest = Path(sys.argv[1])

entries = []

for line in manifest.read_text().splitlines():
    if not line.strip():
        continue

    digest, separator, filename = line.partition("  ")

    if not separator or len(digest) != 64:
        raise RuntimeError("Invalid checksum entry")

    path = Path(filename)

    if path.is_absolute() or ".." in path.parts:
        raise RuntimeError("Unsafe artifact path")

    current = hashlib.sha256(
        path.read_bytes()
    ).hexdigest()

    if path.suffix != ".map" and current != digest:
        raise RuntimeError(
            f"Executable artifact changed: {filename}"
        )

    entries.append(f"{current}  {filename}")

if not entries:
    raise RuntimeError("Empty checksum manifest")

temporary = Path("SHA256SUMS.final.tmp")

temporary.write_text(
    "\n".join(entries) + "\n"
)

temporary.replace("SHA256SUMS")
PY

sha256sum -c SHA256SUMS

cp SHA256SUMS "$AUDIT/SHA256SUMS.cloudflare"

echo "PASS: original manifest preserved"
echo "PASS: executable artifacts unchanged"
echo "PASS: optimized maps verified"
echo "PASS: final release integrity"
