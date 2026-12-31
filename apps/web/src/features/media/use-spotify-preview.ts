import { useEffect, useState } from "react";
import { getCachedLinkSync, loadLink, type LinkMetadata } from "../../utils/link-cache";
import { measureAsync } from "../../app/observability/performance";

/** Preview data never blocks navigation; stale data is refreshed in place. */
export function useLinkPreviewState(href: string, enabled = true) {
  const [entry, setEntry] = useState<LinkMetadata | undefined>(() => getCachedLinkSync(href));
  const [settledHref, setSettledHref] = useState("");
  useEffect(() => {
    if (!enabled || !href) return;
    const controller = new AbortController();
    const accept = (value: LinkMetadata | undefined) => {
      if (!controller.signal.aborted && value) setEntry(value);
    };
    const load = () => {
      accept(getCachedLinkSync(href));
      void measureAsync("spotify.preview.ready", () =>
        loadLink(href, controller.signal, false, accept),
      ).then(accept).catch(() => undefined).finally(() => {
        if (!controller.signal.aborted) setSettledHref(href);
      });
    };
    load();
    window.addEventListener("online", load);
    return () => {
      controller.abort();
      window.removeEventListener("online", load);
    };
  }, [href, enabled]);
  return {
    entry: enabled ? (entry?.url === href ? entry : getCachedLinkSync(href)) : undefined,
    settled: enabled && settledHref === href,
  };
}

export function useSpotifyPreview(href: string, enabled = true) {
  return useLinkPreviewState(href, enabled).entry;
}
