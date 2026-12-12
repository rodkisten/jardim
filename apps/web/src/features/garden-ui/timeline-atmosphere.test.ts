import { describe, expect, it } from "vitest";
import { timelineAtmosphere } from "./timeline-atmosphere";

const fence = (value: unknown) =>
  "```garden\n" + JSON.stringify(value) + "\n```";
const theme = {
  type: "theme",
  primary: "#80c9a4",
  primaryForeground: "#17241e",
};

describe("timeline atmosphere", () => {
  it("ignores unthemed notes and disabled previews", () => {
    expect(timelineAtmosphere("# Nota", true)).toBeUndefined();
    expect(timelineAtmosphere(fence(theme), false)).toBeUndefined();
  });

  it("uses the first valid theme and preserves explicit zero settings", () => {
    const source = [
      fence({ type: "theme" }),
      fence({ ...theme, grain: 0, intensity: 0 }),
      fence({ ...theme, primary: "#abcdef" }),
    ].join("\n\n");
    expect(timelineAtmosphere(source, true)).toMatchObject({
      "--garden-primary": theme.primary,
      "--garden-atmosphere-intensity": "0%",
      "--garden-atmosphere-grain": "0",
    });
  });
});
