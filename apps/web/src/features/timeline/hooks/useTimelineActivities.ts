import { useInfiniteQuery } from "@tanstack/react-query";
import { useContext, useMemo } from "react";
import { TimelineActivityContext } from "./activity-source-context";
import type { Source } from "../../activity/lib/types";


function useSource(source: Source, enabled: boolean) {
  const transport = useContext(TimelineActivityContext);
  return useInfiniteQuery({
    queryKey: ["timeline", "activity", transport.key, source],
    initialPageParam: "",
    queryFn: ({ pageParam, signal }) => transport.page(source, pageParam, signal),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: enabled && transport.enabled,
    retry: 1,
  });
}

export function useTimelineActivities(source: string) {
  const selected = source.split(",");
  const google = useSource(
    "google_my_activity",
    source === "all" || selected.includes("google"),
  );
  const youtube = useSource(
    "youtube_history",
    source === "all" || selected.includes("youtube"),
  );
  const includeGoogle = source === "all" || selected.includes("google");
  const includeYouTube = source === "all" || selected.includes("youtube");
  const items = useMemo(
    () =>
      [
        ...(includeGoogle ? (google.data?.pages ?? []) : []),
        ...(includeYouTube ? (youtube.data?.pages ?? []) : []),
      ].flatMap((page) => page.items),
    [google.data, youtube.data, includeGoogle, includeYouTube],
  );
  return { google, youtube, items };
}
