import type { Memory } from "@rodkisten/jardim-contracts";
import { culturalLink } from "./cultural-link";
import { extractLinks } from "./link-preview";
export function timelineMediaLinks(memory: Memory) {
  const urls = extractLinks(memory.body);
  const visit = (value: unknown, depth = 0) => {
    if (depth > 12 || !value || typeof value !== "object") return;
    const node = value as {
      attrs?: { href?: unknown };
      content?: unknown[];
      marks?: unknown[];
    };
    if (typeof node.attrs?.href === "string") urls.push(node.attrs.href);
    for (const child of [
      ...(Array.isArray(node.content) ? node.content : []),
      ...(Array.isArray(node.marks) ? node.marks : []),
    ].slice(0, 500))
      visit(child, depth + 1);
  };
  visit(memory.richDocument);
  return [
    ...new Set(
      urls
        .map((url) => culturalLink(url))
        .filter(
          (link) =>
            link &&
            ((link.provider === "Spotify" &&
              ["track", "album", "playlist", "episode", "show"].includes(
                link.kind,
              )) ||
              (["YouTube", "Vimeo"].includes(link.provider) &&
                link.kind === "video")),
        )
        .map((link) => link!.href),
    ),
  ];
}

export function spotifyLinks(memory: Memory) {
  return timelineMediaLinks(memory).filter((href) =>
    href.startsWith("https://open.spotify.com/"),
  );
}

export function spotifyTracks(memory: Memory) {
  return spotifyLinks(memory).filter((href) =>
    href.startsWith("https://open.spotify.com/track/"),
  );
}
