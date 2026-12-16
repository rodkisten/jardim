import { describe, expect, it } from "vitest"
import { selectSourceMode } from "./source-policy"

describe("private source policy", () => {
  const state = { isPending: false, isError: false }
  it("uses browser only for explicitly unconfigured backend", () => {
    expect(selectSourceMode({ ...state, data: { available: false, session: "unconfigured" } })).toBe("browser")
  })
  it("uses service only for authenticated backend", () => {
    expect(selectSourceMode({ ...state, data: { available: true, session: "authenticated" } })).toBe("service")
  })
  it("locks anonymous and unavailable sessions", () => {
    for (const session of ["anonymous", "unavailable"] as const)
      expect(selectSourceMode({ ...state, data: { available: true, session } })).toBe("locked")
  })
  it("locks failed probes even with stale authenticated data", () => {
    expect(selectSourceMode({ ...state, isError: true, data: { available: true, session: "authenticated" } })).toBe("locked")
  })
  it("waits for initial probe and locks missing or inconsistent data", () => {
    expect(selectSourceMode({ ...state, isPending: true })).toBe("pending")
    expect(selectSourceMode(state)).toBe("locked")
    expect(selectSourceMode({ ...state, data: { available: false, session: "authenticated" } })).toBe("locked")
  })
})
