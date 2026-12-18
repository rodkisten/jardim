import { performance } from "node:perf_hooks"
const base = process.env.RSC_BENCH_URL ?? "http://127.0.0.1:4179"
const samples = Number(process.env.RSC_BENCH_SAMPLES ?? 20)
if (!Number.isInteger(samples) || samples < 5 || samples > 200)
  throw new Error("Invalid sample count")
const routes = [
  { mode: "RSC + SSR HTML", path: "/?reading=alexandria" },
  { mode: "React Flight", path: "/_.rsc?reading=alexandria" },
]
async function measure(path) {
  const start = performance.now()
  const response = await fetch(new URL(path, base), {
    cache: "no-store",
    headers: { "accept-encoding": "identity" },
  })
  if (!response.ok || !response.body)
    throw new Error("Unexpected response: " + response.status)
  const reader = response.body.getReader()
  let firstByte,
    bytes = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    if (value.byteLength && firstByte === undefined)
      firstByte = performance.now() - start
    bytes += value.byteLength
  }
  if (firstByte === undefined) throw new Error("Empty response")
  return { firstByte, total: performance.now() - start, bytes }
}
function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b)
  return Number(sorted[Math.ceil(sorted.length * p) - 1].toFixed(2))
}
for (const route of routes)
  for (let i = 0; i < 3; i++) await measure(route.path)
const results = routes.map((route) => ({ ...route, samples: [] }))
for (let i = 0; i < samples; i++) {
  for (const route of i % 2 ? [...results].reverse() : results)
    route.samples.push(await measure(route.path))
}
const summary = results.map(({ mode, samples: rows }) => ({
  mode,
  samples: rows.length,
  firstByteP50Ms: percentile(
    rows.map((r) => r.firstByte),
    0.5,
  ),
  firstByteP95Ms: percentile(
    rows.map((r) => r.firstByte),
    0.95,
  ),
  totalP50Ms: percentile(
    rows.map((r) => r.total),
    0.5,
  ),
  totalP95Ms: percentile(
    rows.map((r) => r.total),
    0.95,
  ),
  decodedBytesP50: percentile(
    rows.map((r) => r.bytes),
    0.5,
  ),
}))
console.log(
  JSON.stringify(
    { environment: "local Worker preview", syntheticDelayMs: 250, summary },
    null,
    2,
  ),
)
