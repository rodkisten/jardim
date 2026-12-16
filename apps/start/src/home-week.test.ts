import { describe, expect, it } from "vitest"
import { homeWeek } from "../../web/src/features/home/components/HomeWeek"

describe("Home editorial calendar", () => {
  it("uses the Jardim timezone before local midnight", () => {
    expect(homeWeek(new Date("2026-12-17T01:00:00Z")).map(d => d.key)).toEqual([
      "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16"
    ])
  })
  it("crosses year boundaries", () => {
    expect(homeWeek(new Date("2027-01-01T15:00:00Z"))[0].key).toBe("2026-12-26")
  })
})
