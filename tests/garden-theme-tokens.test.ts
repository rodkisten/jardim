import { expect, test } from "vitest";
import {
  themeSchema,
  themeStyle,
} from "../apps/web/src/features/garden-ui/theme-tokens";

const theme = themeSchema.parse({
  type: "theme",
  primary: "#80CBA0",
  primaryForeground: "#171717",
});

test("saved themes keep their explicit accent and neutral surface", () => {
  expect(themeStyle(theme)).toMatchObject({
    "--garden-primary": "#80CBA0",
    "--garden-ring": "#80CBA0",
    "--chart-1": "#80CBA0",
    "--garden-card": "var(--garden-atmosphere-base, #1b1c20)",
    "--garden-atmosphere-intensity": "12%",
    "--garden-atmosphere-grain": "0.04",
  });
  expect(themeStyle(theme)).not.toHaveProperty("--garden-preview-accent");
});

test("preview animates only the selected accent without changing secondary chart colors", () => {
  expect(
    themeStyle({ ...theme, intensity: 5, grain: 11, chart: ["#80BDF5"] }, true),
  ).toMatchObject({
    "--garden-preview-accent": "#80CBA0",
    "--garden-primary": "var(--garden-preview-accent)",
    "--garden-ring": "var(--garden-preview-accent)",
    "--reader-accent": "var(--garden-preview-accent)",
    "--jardim-brand-readable": "var(--garden-preview-accent)",
    "--chart-1": "var(--garden-preview-accent)",
    "--chart-2": "#80BDF5",
    "--garden-atmosphere-intensity": "5%",
    "--garden-atmosphere-grain": "0.11",
  });
});
