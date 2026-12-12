import { safeWebUrl } from "./link-preview";

export const socialMarkerPrefix = "![Embed](jardim-embed:";
export const culturalMarker = (url: string) =>
  socialMarkerPrefix + encodeURIComponent(url) + ")";
export type SocialMode = "link" | "card" | "embed";

function normalizeMode(value: unknown): SocialMode {
  return value === "link" || value === "card" ? value : "embed";
}

export function serializeSocialMarker(href: string, mode: unknown) {
  return culturalMarker(href).replace(/\)$/, "|" + normalizeMode(mode) + ")");
}

export function parseSocialMarker(line: string) {
  const match =
    /^!\[Embed\]\(jardim-embed:([^|)]+)(?:\|(link|card|embed))?\)$/.exec(
      line.trim(),
    );
  if (!match) return undefined;
  try {
    const href = safeWebUrl(decodeURIComponent(match[1]))?.href;
    return href ? { href, mode: normalizeMode(match[2]) } : undefined;
  } catch {
    return undefined;
  }
}
