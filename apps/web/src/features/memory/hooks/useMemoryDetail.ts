import { useDeferredValue, useMemo } from "react";
import { useSearch } from "@tanstack/react-router";
import { selectNoteNavigation } from "../../../utils/note-navigation";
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
  const navigation = useMemo(
    () =>
      selectNoteNavigation(
        all,
        id,
        context ?? {},
        Intl.DateTimeFormat().resolvedOptions().timeZone,
      ),
    [all, id, context],
  );
  const memory = all.find((item) => item.id === id);
  return {
    all,
    loading,
    error,
    hashtagIndex,
    context,
    reader,
    ...navigation,
    memory,
  };
}
