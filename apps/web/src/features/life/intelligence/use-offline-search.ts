import { useEffect, useRef, useState } from "react";
import type { LifeEntry, LifeContext } from "@rodkisten/jardim-contracts/life";
import type { OfflineHit } from "./offline-search";
import { OfflineSearchClient, openSearchTransport } from "./worker-client";

type Result = {
  entries: readonly LifeEntry[];
  contexts: readonly LifeContext[];
  query: string;
  anchorId?: string;
  hits: OfflineHit[];
  failed?: boolean;
};

// Never display results from an older snapshot or query, even for one render.
export function useOfflineSearch(
  entries: readonly LifeEntry[] | undefined,
  contexts: readonly LifeContext[],
  query: string,
  anchorId?: string,
) {
  const client = useRef<OfflineSearchClient | null>(null);
  const [result, setResult] = useState<Result | undefined>();

  useEffect(() => {
    let cancelled = false;
    const cancel = () => {
      cancelled = true;
    };
    if (!entries || !query.trim()) {
      client.current?.close();
      client.current = null;
      queueMicrotask(() => {
        if (!cancelled) setResult(undefined);
      });
      return cancel;
    }
    const run = async () => {
      try {
        const current = (client.current ??= new OfflineSearchClient(
          openSearchTransport(),
        ));
        const hits = await current.search(entries, contexts, {
          text: query,
          limit: 10000,
          anchorId,
        });
        if (!cancelled && hits) {
          setResult({ entries, contexts, query, anchorId, hits });
        }
      } catch {
        if (cancelled) return;
        client.current?.close();
        client.current = null;
        setResult({
          entries,
          contexts,
          query,
          anchorId,
          hits: [],
          failed: true,
        });
      }
    };
    void run();
    return cancel;
  }, [entries, contexts, query, anchorId]);

  useEffect(
    () => () => {
      client.current?.close();
      client.current = null;
    },
    [],
  );

  if (
    result?.entries !== entries ||
    result?.contexts !== contexts ||
    result?.query !== query ||
    result?.anchorId !== anchorId
  )
    return undefined;
  return result;
}
