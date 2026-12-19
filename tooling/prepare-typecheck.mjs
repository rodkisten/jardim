import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const run = (...args) =>
  execFileSync("pnpm", args, { cwd: root, stdio: "inherit" });

// Clean checkouts, including isolated Orb worktrees, do not have generated
// declarations, Prisma client or the API's embedded assets yet.
if (!existsSync(root + "worker-configuration.d.ts"))
  run("exec", "wrangler", "types");
if (!existsSync(root + "packages/database/src/generated/prisma/client.ts"))
  run("db:generate");
if (!existsSync(root + "apps/api/src/assets.generated.ts")) {
  run("--filter", "@rodkisten/jardim-api", "build:assets");
  execFileSync(process.execPath, ["tooling/assets.mjs"], {
    cwd: root,
    stdio: "inherit",
  });
}
