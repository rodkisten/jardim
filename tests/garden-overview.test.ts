import { describe, expect, it } from "vitest";
import { parseGardenBlock } from "../apps/web/src/features/garden-ui/schema";
const payload = {
  type: "overview",
  schema_version: 1,
  title: "Rodlog",
  status: "passed",
  components: [
    {
      type: "command-result",
      status: "passed",
      duration_ms: 2.31,
      exit_code: 0,
    },
    {
      type: "log-viewer",
      events: [
        { sequence: 1, tool: "generic", level: "info", text: "Hello Garden" },
      ],
      truncated: false,
    },
  ],
};
describe("Rodlog overview import", () => {
  it("accepts raw Rodlog JSON without garden metadata", () =>
    expect(parseGardenBlock(JSON.stringify(payload)).ok).toBe(true));
  it("rejects unknown components and versions", () => {
    expect(
      parseGardenBlock(JSON.stringify({ ...payload, schema_version: 2 })).ok,
    ).toBe(false);
    expect(
      parseGardenBlock(
        JSON.stringify({ ...payload, components: [{ type: "arbitrary" }] }),
      ).ok,
    ).toBe(false);
  });
});
