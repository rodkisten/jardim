import { useEffect } from "react";
import type { LifeContext, LifeEntry } from "@rodkisten/jardim-contracts/life";
import { searchSnapshot } from "./search-snapshot";
import { maintainExistingVectors } from "./real-vector-cache";

export function useSemanticMaintenance(
  entries: readonly LifeEntry[] | undefined,
  contexts: readonly LifeContext[] | undefined,
) {
  useEffect(() => {
    if (!entries || !contexts) return;
    const controller = new AbortController();
    void maintainExistingVectors(
      searchSnapshot(entries, contexts),
      controller.signal,
    ).catch(() => {
      // The derived index is fail-closed: the Worker revalidates before use.
    });
    return () => controller.abort();
  }, [entries, contexts]);
}
