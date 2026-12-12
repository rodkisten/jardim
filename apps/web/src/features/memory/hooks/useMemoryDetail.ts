import { useDeferredValue, useMemo } from "react";
import { useSearch } from "@tanstack/react-router";
import { selectTimelineContext } from "../../../utils/timeline-context";
import { buildHashtagIndex } from "../../../utils/hashtags";
import { useMemories } from "../../../hooks/useMemories";
export function useMemoryDetail(id: string) {
  const { memories: all, loading, error } = useMemories();
  const deferredAll = useDeferredValue(all, []);
  const hashtagIndex = useMemo(
    () => buildHashtagIndex(deferredAll),
    [deferredAll],
  );
  const { context, reader } = useSearch({ from: "/memories/$id" });
  const filtered = useMemo(
    () =>
      selectTimelineContext(
        deferredAll,
        context ?? {},
        Intl.DateTimeFormat().resolvedOptions().timeZone,
      ),
    [deferredAll, context],
  );
  const memories = filtered.some((item) => item.id === id) ? filtered : all;
  const index = memories.findIndex((item) => item.id === id);
  const memory = all.find((item) => item.id === id);
  const newer = index > 0 ? memories[index - 1] : undefined;
  const older = index >= 0 ? memories[index + 1] : undefined;
  return {
    all,
    loading,
    error,
    hashtagIndex,
    context,
    reader,
    memories,
    index,
    memory,
    newer,
    older,
  };
}
