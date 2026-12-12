import { useInfiniteQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { fetchActivityArchive } from "../../activity/lib/api";
import type { Source } from "../../activity/lib/types";
import { isPreview } from "../../../utils/preview";

function useSource(source: Source, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: ["timeline", "activity", source],
    initialPageParam: "",
    queryFn: ({ pageParam }) => fetchActivityArchive({ source }, pageParam),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: enabled && !isPreview,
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
