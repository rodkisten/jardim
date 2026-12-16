import { readFileSync } from "node:fs"

const log = readFileSync(process.argv[2], "utf8").replace(/\x1b\[[0-9;]*m/g, "")
const match = log.match(/Total Upload:\s*[\d.]+\s*(?:KiB|MiB|B)\s*\/\s*gzip:\s*([\d.]+)\s*(KiB|MiB|B)/i)
if (!match) throw new Error("Wrangler upload size not found")
const bytes = Number(match[1]) * ({ kib: 1024, mib: 1048576, b: 1 }[match[2].toLowerCase()])
const limit = 10 * 1024 * 1024
console.log("Worker gzip: " + (bytes / 1048576).toFixed(3) + " MiB / 10 MiB")
if (bytes > limit) {
  console.error("Worker upload budget exceeded")
  if (process.env.RSC_STRICT_BUDGET === "1") process.exitCode = 1
}
