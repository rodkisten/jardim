import { readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";

const MIB = 1024 * 1024;

export const DEFAULT_BUDGET = 12 * MIB;

export function stripSourcesContent(map) {
  if (!map || typeof map !== "object") {
    throw new TypeError("Invalid sourcemap");
  }

  if (map.version !== 3) {
    throw new Error("Unsupported sourcemap version");
  }

  const { sourcesContent: _sourcesContent, ...result } = map;

  if (Array.isArray(map.sections)) {
    result.sections = map.sections.map((section) => {
      if (!section.map) {
        return section;
      }

      return {
        ...section,
        map: stripSourcesContent(section.map),
      };
    });
  }

  return result;
}

function findMaps(directory) {
  return readdirSync(directory, {
    withFileTypes: true,
  }).flatMap((entry) => {
    const path = join(directory, entry.name);

    if (entry.isDirectory()) {
      return findMaps(path);
    }

    if (entry.isFile() && entry.name.endsWith(".map")) {
      return [path];
    }

    return [];
  });
}

function compressedSize(content) {
  return gzipSync(content).byteLength;
}

function formatSize(bytes) {
  return `${(bytes / MIB).toFixed(3)} MiB`;
}

export function optimizeWorkerSourcemaps(
  directory,
  { budget = DEFAULT_BUDGET, dryRun = false } = {},
) {
  const paths = findMaps(directory);

  if (paths.length === 0) {
    throw new Error(`No Worker sourcemaps found: ${directory}`);
  }

  const entries = paths.map((path) => {
    const original = readFileSync(path);
    const map = JSON.parse(original.toString("utf8"));
    const optimized = stripSourcesContent(map);

    const candidate = Buffer.from(JSON.stringify(optimized));

    const before = compressedSize(original);
    const candidateSize = compressedSize(candidate);

    const content = candidateSize < before ? candidate : original;

    return {
      path,
      content,
      before,
      after: compressedSize(content),
    };
  });

  const before = entries.reduce((sum, entry) => sum + entry.before, 0);

  const after = entries.reduce((sum, entry) => sum + entry.after, 0);

  const savings = before - after;

  console.log(`MAPS: ${entries.length}`);
  console.log(`BEFORE: ${formatSize(before)}`);
  console.log(`AFTER: ${formatSize(after)}`);
  console.log(`SAVINGS: ${formatSize(savings)}`);
  console.log(`BUDGET: ${formatSize(budget)}`);

  for (const entry of [...entries]
    .sort((a, b) => b.before - b.after - (a.before - a.after))
    .slice(0, 10)) {
    console.log(
      `${formatSize(entry.before)} -> ` +
        `${formatSize(entry.after)} | ${entry.path}`,
    );
  }

  if (after > budget) {
    throw new Error("Worker sourcemap budget exceeded");
  }

  if (!dryRun) {
    for (const entry of entries) {
      if (entry.after >= entry.before) {
        continue;
      }

      const temporary = `${entry.path}.optimized`;

      writeFileSync(temporary, entry.content);
      renameSync(temporary, entry.path);
    }
  }

  console.log(
    dryRun
      ? "PASS: dry-run sourcemap budget"
      : "PASS: optimized sourcemap budget",
  );

  return {
    files: entries.length,
    before,
    after,
    savings,
  };
}

const entrypoint = process.argv[1];

if (entrypoint && import.meta.url === pathToFileURL(resolve(entrypoint)).href) {
  const directory = process.argv[2];

  if (!directory) {
    throw new Error(
      "Usage: optimize-worker-sourcemaps.mjs " + "<directory> [--dry-run]",
    );
  }

  optimizeWorkerSourcemaps(resolve(directory), {
    dryRun: process.argv.includes("--dry-run"),
  });
}
