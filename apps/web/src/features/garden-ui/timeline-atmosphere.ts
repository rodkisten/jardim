import {
  gardenMarkdownParts,
  hasGardenMarkdown,
} from "../../utils/markdown-engine";
import { readTheme, themeStyle } from "./theme-tokens";

export function timelineAtmosphere(source: string, enabled: boolean) {
  if (!enabled || !hasGardenMarkdown(source)) return undefined;
  for (const part of gardenMarkdownParts(source)) {
    if (part.type !== "garden") continue;
    const result = readTheme(part.source);
    if (result?.success) return themeStyle(result.data);
  }
  return undefined;
}
