import type { Plugin } from "vite"

// The Start route factory always supplies the four SSR overrides.
// Keep route metadata and validators identical in both environments.
export function routeBoundary(): Plugin {
  return {
    name: "jardim-server-route-boundary",
    enforce: "pre",
    apply: "build",
    transform(code, id) {
      if (this.environment.name !== "ssr") return
      const path = id.split("?")[0].replaceAll("\\", "/")
      if (!/\/apps\/web\/src\/react\/routes\/(journal|culture|system)\.tsx$/.test(path)) return
      const next = code
        .replace(/import \{ Home \} from "[^"]+Home"/, 'const Home = () => null')
        .replace(/import\("(\.\.\/\.\.\/features\/[^"]+)"\)/g,
          'Promise.reject(new Error("Client-only route import executed on SSR"))')
      if (next === code) return
      return { code: next, map: null }
    },
  }
}
