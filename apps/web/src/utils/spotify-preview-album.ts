export function spotifyPreviewAlbum(
  description?: string,
): { artist: string; album: string } | undefined {
  const parts = description?.split(" · ").map((part) => part.trim());
  if (
    !parts ||
    parts.length < 3 ||
    !parts[0] ||
    !parts[1] ||
    !/^song$/i.test(parts[2] ?? "")
  )
    return undefined;
  return { artist: parts[0], album: parts[1] };
}
