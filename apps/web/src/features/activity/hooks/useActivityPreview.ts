import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getCachedLinkSync, loadLink, type LinkMetadata } from "../../../utils/link-cache";
import { isPreview } from "../../../utils/preview";

export function useActivityPreview(url: string | undefined, enabled: boolean, prepared?: Pick<LinkMetadata, "title" | "description" | "host" | "imageAsset" | "iconAsset">) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    if (!enabled || !url || near || isPreview) return;
    const element = ref.current;
    if (!element) return;
    if (typeof IntersectionObserver === "undefined") {
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: "1600px 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [enabled, url, near]);

  // The shared loader deduplicates URLs and stores binary thumbnails in Dexie.
  const query = useQuery({
    queryKey: ["activity-preview", url],
    queryFn: async ({ signal }) =>
      url ? ((await loadLink(url, signal)) ?? null) : null,
    enabled: Boolean(enabled && near && url && !isPreview && !prepared),
    initialData: () => url ? getCachedLinkSync(url) : undefined,
    initialDataUpdatedAt: () => url ? getCachedLinkSync(url)?.updatedAt : undefined,
    staleTime: 300_000,
    gcTime: 300_000,
    networkMode: "always",
    retry: false,
    refetchOnWindowFocus: false,
  });
  return {
    ref,
    metadata: enabled ? (prepared && url ? { ...prepared, url, updatedAt: 0, image: undefined, icon: undefined } : query.data) : undefined,
    loading: enabled && !prepared && query.data === undefined,
  };
}
