import { useEffect, useRef, useState } from "react";
import type { LifeEntry, LifeContext } from "@rodkisten/jardim-contracts/life";
import { OfflineLifeSearch, type OfflineHit } from "./offline-search";

type Result = {
  entries: readonly LifeEntry[];
  contexts: readonly LifeContext[];
  query: string;
  anchorId?: string;
  hits: OfflineHit[];
  failed?: boolean;
};

// Scoped to the mounted private view. Do not show results from an older
// snapshot while reconciliation is pending, even for a single render.
export function useOfflineSearch(
  entries: readonly LifeEntry[] | undefined,
  contexts: readonly LifeContext[],
  query: string,
  anchorId?: string,
) {
  const index = useRef<OfflineLifeSearch | null>(null);
  const snapshot = useRef<{ entries: readonly LifeEntry[]; contexts: readonly LifeContext[] } | null>(null);
  const [result, setResult] = useState<Result | undefined>();
  useEffect(() => {
    if (!entries || !query.trim()) {
      index.current?.clear();
      snapshot.current = null;
      setResult(undefined);
      return;
    }
    const current = (index.current ??= new OfflineLifeSearch());
    try {
      if (snapshot.current?.entries !== entries || snapshot.current?.contexts !== contexts) {
        current.reconcile(entries, contexts);
        snapshot.current = { entries, contexts };
      }
      const hits = current.search({ text: query, limit: 10000, anchorId });
      setResult({ entries, contexts, query, anchorId, hits });
    } catch {
      current.clear();
      snapshot.current = null;
      setResult({ entries, contexts, query, anchorId, hits: [], failed: true });
    }
  }, [entries, contexts, query, anchorId]);

  useEffect(() => () => {
    index.current?.clear();
    index.current = null;
    snapshot.current = null;
  }, []);

  if (result?.entries !== entries || result?.contexts !== contexts ||
    result?.query !== query || result?.anchorId !== anchorId) return undefined;
  return result;
}
