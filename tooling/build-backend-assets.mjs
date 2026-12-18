import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { writeOcrDistribution } from "./ocr-distribution.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));

const frontend = resolve(root, "apps/web/public");
const output = resolve(root, "dist/backend-assets");

await rm(output, {
  recursive: true,
  force: true,
});

await mkdir(output, { recursive: true });

const publicAssets = [
  "icon.svg",
  "icon-180.png",
  "icon-192.png",
  "icon-512.png",
  "manifest.webmanifest",
  "sw.js",
];

for (const name of publicAssets) {
  await cp(resolve(frontend, name), resolve(output, name));

  console.log("PUBLIC", name);
}

await writeOcrDistribution(output);

execFileSync(
  process.execPath,
  [resolve(root, "tooling/build-capture.mjs"), output],
  {
    cwd: root,
    stdio: "inherit",
  },
);

await cp(
  resolve(root, "packages/girassol/src/tokens.css"),
  resolve(output, "theme.css"),
);

const inventory = [];

for (const entry of await readdir(output, {
  recursive: true,
  withFileTypes: true,
})) {
  if (!entry.isFile()) continue;

  const file = resolve(entry.parentPath, entry.name);

  const content = await readFile(file);

  inventory.push({
    path: file.slice(output.length + 1),
    bytes: content.length,
    sha256: createHash("sha256").update(content).digest("hex"),
  });
}

inventory.sort((a, b) => a.path.localeCompare(b.path));

await writeFile(
  resolve(root, "dist/backend-assets.inventory.json"),
  JSON.stringify(inventory, null, 2) + "\n",
);

console.log("Files:", inventory.length);

console.log(
  "Bytes:",
  inventory.reduce((sum, item) => sum + item.bytes, 0),
);

console.log("PASS: independent backend assets");
