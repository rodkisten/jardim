import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { isPreview } from "../../../utils/preview";
import { fetchActivityArchive, fetchActivityOverview } from "../lib/api";
import type { Source } from "../lib/types";

export function useActivityArchive(filters: {
  q?: string;
  source?: Source;
  product?: string;
}) {
  const overview = useQuery({
    queryKey: ["activity", "overview"],
    queryFn: fetchActivityOverview,
    enabled: !isPreview,
    refetchInterval: 60000,
    retry: 1,
  });
  const archive = useInfiniteQuery({
    queryKey: [
      "activity",
      "archive",
      filters.q,
      filters.source,
      filters.product,
    ],
    initialPageParam: "",
    queryFn: ({ pageParam }) => fetchActivityArchive(filters, pageParam),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: !isPreview,
    retry: 1,
  });
  const items = useMemo(
    () => archive.data?.pages.flatMap((page) => page.items) ?? [],
    [archive.data],
  );
  const refresh = () => {
    void overview.refetch();
    void archive.refetch();
  };
  return { overview, archive, items, refresh };
}
