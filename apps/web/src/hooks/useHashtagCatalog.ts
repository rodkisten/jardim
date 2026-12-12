import { useMemo } from "react";
import { useMemories } from "./useMemories";
import { buildHashtagIndex } from "../utils/hashtags";
import { hashtagCandidates } from "../utils/hashtag-suggestions";

// The underlying Dexie liveQuery follows edits, deletions, restores and cross-tab writes.
export function useHashtagCatalog() {
  const { memories, loading, error } = useMemories();
  const candidates = useMemo(
    () => hashtagCandidates(buildHashtagIndex(memories)),
    [memories],
  );
  return { candidates, loading, error };
}
