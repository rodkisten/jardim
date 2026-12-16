import { describe, expect, it } from "vitest"
import { pruneBrowserRoutes } from "../route-boundary"

describe("SSR route boundary", () => {
  it("removes eager Home and lazy browser page dependencies", () => {
    const source = 'import { Home } from "../../features/home/pages/Home"\nconst studio = () => import("../../features/studio/pages/Studio")'
    const result = pruneBrowserRoutes(source)
    expect(result).not.toContain("../../features/")
    expect(result).toContain("const Home = () => null")
    expect(result).toContain("Promise.reject")
  })

  it("preserves route metadata, validators and unrelated imports", () => {
    const source = 'import { createRoute } from "@tanstack/react-router"\nconst route = { path: "/studio", ssr: false, validateSearch: (s) => s }'
    expect(pruneBrowserRoutes(source)).toBe(source)
  })
})
