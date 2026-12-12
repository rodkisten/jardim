import { cp, mkdir, mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const root = fileURLToPath(new URL("../", import.meta.url));
const output = join(root, "dist", "overview");
const stage = await mkdtemp(join(tmpdir(), "girassol-overview-"));
try {
  await mkdir(output, { recursive: true });
  await cp(
    join(root, "packages/girassol/src/react/overview"),
    join(stage, "src"),
    {
      recursive: true,
    },
  );
  await cp(
    join(root, "packages/contracts/src/overview.ts"),
    join(stage, "src/schema.ts"),
  );
  await writeFile(
    join(stage, "src/types.ts"),
    "export type { OverviewPayload, OverviewComponent } from './schema';\n",
  );
  const source = JSON.parse(
    await readFile(join(root, "packages/girassol/package.json"), "utf8"),
  );
  const contracts = JSON.parse(
    await readFile(join(root, "packages/contracts/package.json"), "utf8"),
  );
  await writeFile(
    join(stage, "package.json"),
    JSON.stringify(
      {
        name: "@rodkisten/girassol-overview",
        version: source.version,
        type: "module",
        exports: { ".": "./src/index.ts", "./schema": "./src/schema.ts" },
        files: ["src"],
        peerDependencies: { react: source.peerDependencies.react },
        dependencies: { zod: contracts.dependencies.zod },
      },
      null,
      2,
    ),
  );
  execFileSync("npm", ["pack", "--pack-destination", output], {
    cwd: stage,
    stdio: "inherit",
  });
} finally {
  await rm(stage, { recursive: true, force: true });
}
