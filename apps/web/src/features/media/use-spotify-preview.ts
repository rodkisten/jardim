import { useEffect, useState } from "react";
import { getCachedLinkSync, loadLink, type LinkMetadata } from "../../utils/link-cache";
import { measureAsync } from "../../app/observability/performance";

/** Preview data never blocks navigation; stale data is refreshed in place. */
export function useSpotifyPreview(href: string) {
  const [entry, setEntry] = useState<LinkMetadata | undefined>(() => getCachedLinkSync(href));
  useEffect(() => {
    const controller = new AbortController();
    setEntry(getCachedLinkSync(href));
    const accept = (value: LinkMetadata | undefined) => {
      if (!controller.signal.aborted && value) setEntry(value);
    };
    void measureAsync("spotify.preview.ready", () =>
      loadLink(href, controller.signal, false, accept),
    ).then(accept).catch(() => undefined);
    return () => controller.abort();
  }, [href]);
  return entry?.url === href ? entry : getCachedLinkSync(href);
}
