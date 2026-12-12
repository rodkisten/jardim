// Migrate only legacy hash routes, not ordinary document anchors.
export function legacyRoute(
  pathname: string,
  hash: string,
): string | undefined {
  if (pathname !== "/" || !hash.startsWith("#/") || hash.startsWith("#//"))
    return;
  const target = hash.slice(1);
  if (
    target.includes("\\") ||
    Array.from(target).some((character) => character.charCodeAt(0) < 32)
  )
    return;
  const url = new URL(target, "https://jardim.invalid");
  if (url.origin !== "https://jardim.invalid") return;
  return url.pathname + url.search + url.hash;
}
