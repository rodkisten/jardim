#!/usr/bin/env bash
set -Eeuo pipefail
cd "$(dirname "$0")/.."
stage="$PWD/dist/worker-release"
verify="$(mktemp -d)"
trap 'rm -rf "$verify"' EXIT
rm -rf "$stage"
pnpm exec wrangler deploy --config "$PWD/wrangler.jsonc" --dry-run --outdir "$stage"
test -s "$stage/worker.js.map"
pnpm --package=@sentry/cli@4.8.0 dlx sentry-cli sourcemaps inject "$stage"
pnpm exec wrangler deploy "$stage/worker.js" --config "$PWD/wrangler.jsonc" --no-bundle --dry-run --outdir "$verify"
node --input-type=module - "$stage" "$verify" <<'JS'
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
const [stage, verify] = process.argv.slice(2);
const map = JSON.parse(readFileSync(join(stage, "worker.js.map"), "utf8"));
const id = map.debug_id || map.debugId;
if (!id || !readFileSync(join(stage, "worker.js"), "utf8").includes(id)) {
  throw new Error("Missing matching Worker Debug ID");
}
const digest = path => createHash("sha256").update(readFileSync(path)).digest("hex");
for (const file of readdirSync(stage)) {
  if (!/\.(js|wasm)$/.test(file)) continue;
  if (digest(join(stage, file)) !== digest(join(verify, file))) {
    throw new Error("Worker artifact changed: " + file);
  }
  console.log("Verified:", file);
}
console.log("Worker Debug ID:", id);
JS
(cd "$stage" && sha256sum worker.js worker.js.map *.wasm > SHA256SUMS)
