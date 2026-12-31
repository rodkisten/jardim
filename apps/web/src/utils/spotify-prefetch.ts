/** Safari does not expose Network Information; default to a modest window. */
export function spotifyPrefetchMargin() {
  if (typeof navigator === "undefined") return "0px";
  const connection = (navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  }).connection;
  if (!navigator.onLine || connection?.saveData || /2g/.test(connection?.effectiveType ?? "")) return "0px";
  return connection?.effectiveType === "4g" ? "360px" : "120px";
}

export function canPrefetchSpotify() {
  return spotifyPrefetchMargin() !== "0px";
}
