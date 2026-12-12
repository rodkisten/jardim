import { describe, expect, it } from "vitest";
import { readTheme, themeSchema, themeStyle } from "./theme-tokens";

const legacy = {
  type: "theme" as const,
  primary: "#80c9a4",
  primaryForeground: "#17241e",
  card: "#17241e",
  foreground: "#80c9a4",
};

describe("garden atmosphere", () => {
  it("accepts legacy palettes without tinting text or cards", () => {
    const theme = themeSchema.parse(legacy);
    expect(themeStyle(theme)).toMatchObject({
      "--garden-primary": legacy.primary,
      "--garden-card": "var(--garden-atmosphere-base, #1b1c20)",
      "--garden-foreground": "var(--garden-atmosphere-ink, #f5f5f5)",
      "--garden-atmosphere-intensity": "12%",
      "--garden-atmosphere-grain": "0.04",
    });
  });

  it("preserves explicitly disabled atmosphere through JSON", () => {
    const result = readTheme(
      JSON.stringify({ ...legacy, intensity: 0, grain: 0 }),
    );
    if (!result?.success) throw new Error("Invalid theme");
    expect(themeStyle(result.data)).toMatchObject({
      "--garden-atmosphere-intensity": "0%",
      "--garden-atmosphere-grain": "0",
    });
  });

  it("rejects out-of-range and fractional settings", () => {
    for (const settings of [
      { intensity: 36 },
      { grain: 13 },
      { intensity: -1 },
      { grain: 0.5 },
    ]) {
      expect(themeSchema.safeParse({ ...legacy, ...settings }).success).toBe(
        false,
      );
    }
  });
});
