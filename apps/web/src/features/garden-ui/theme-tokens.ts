import type { CSSProperties } from "react";
import { z } from "zod";

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
export const themeSchema = z
  .object({
    type: z.literal("theme"),
    primary: hex,
    primaryForeground: hex,
    card: hex.optional(),
    foreground: hex.optional(),
    muted: hex.optional(),
    mutedForeground: hex.optional(),
    border: hex.optional(),
    chart: z.array(hex).max(4).optional(),
    intensity: z.number().int().min(0).max(35).optional(),
    grain: z.number().int().min(0).max(12).optional(),
  })
  .strict();
export function readTheme(source: string) {
  try {
    const value: unknown = JSON.parse(source);
    return themeSchema.safeParse(value);
  } catch {
    return undefined;
  }
}
export function themeStyle(
  theme: z.infer<typeof themeSchema>,
  animateTheme = false,
): CSSProperties {
  const accent = animateTheme ? "var(--garden-preview-accent)" : theme.primary;
  const palette = {
    primary: accent,
    "primary-foreground": theme.primaryForeground,
    foreground: "var(--garden-atmosphere-ink, #f5f5f5)",
    card: "var(--garden-atmosphere-base, #1b1c20)",
    "card-foreground": "var(--garden-atmosphere-ink, #f5f5f5)",
    muted: "var(--garden-atmosphere-muted, #303136)",
    "muted-foreground": "var(--garden-atmosphere-secondary, #bdbdc4)",
    border: "var(--garden-atmosphere-border, #34353a)",
    ring: accent,
  };
  const tokens: Record<string, string> = {};
  if (animateTheme) tokens["--garden-preview-accent"] = theme.primary;
  for (const [key, value] of Object.entries(palette)) {
    tokens["--garden-" + key] = value;
    tokens["--" + key] = "var(--garden-" + key + ")";
  }
  tokens["--garden-atmosphere-intensity"] = (theme.intensity ?? 12) + "%";
  tokens["--garden-atmosphere-grain"] = String((theme.grain ?? 4) / 100);
  tokens["--jardim-brand-readable"] = accent;
  tokens["--reader-ink"] = palette.foreground;
  tokens["--reader-accent"] = accent;
  tokens["--chart-1"] = accent;
  theme.chart?.forEach((color, index) => {
    tokens["--chart-" + (index + 2)] = color;
  });
  return tokens as CSSProperties;
}
