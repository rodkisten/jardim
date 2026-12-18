import type { Plugin } from "vite"

export function bundleAudit(): Plugin {
  return {
    name: "jardim-bundle-audit",
    apply: "build",
    generateBundle(_options, bundle) {
      const packages = new Map<string, number>()
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== "chunk") continue
        for (const [id, module] of Object.entries(chunk.modules)) {
          const normalized = id.replaceAll("\\", "/")
          const parts = normalized.split("/node_modules/")
          const tail = parts.length > 1 ? parts.at(-1)! : ""
          const name = tail ? tail.split("/").slice(0, tail.startsWith("@") ? 2 : 1).join("/") : normalized.includes("/apps/web/") ? "jardim-web" : "workspace/other"
          packages.set(name, (packages.get(name) ?? 0) + module.renderedLength)
        }
      }
      const report = [...packages].sort((a, b) => b[1] - a[1]).map(([name, bytes]) => ({ name, bytes }))
      this.emitFile({ type: "asset", fileName: "bundle-attribution.json", source: JSON.stringify(report, null, 2) })
      this.info("Bundle attribution: " + report.slice(0, 12).map(({ name, bytes }) => name + "=" + Math.round(bytes / 1024) + " KiB").join(", "))
    },
  }
}
