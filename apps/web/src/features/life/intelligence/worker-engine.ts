import { OfflineLifeSearch, type OfflineHit } from "./offline-search";
import type { SearchSnapshot } from "./search-snapshot";

export interface WorkerRequest {
  revision: number;
  snapshot?: SearchSnapshot;
  query: {
    text: string;
    limit: number;
    anchorId?: string;
    mode?: "lexical" | "synthetic-hybrid";
  };
}

export interface WorkerResponse {
  revision: number;
  hits: OfflineHit[];
}

// The worker owns the index. All calls are synchronous within its event loop,
// so replacing a snapshot and searching it constitute a single operation.
export function createWorkerEngine() {
  const index = new OfflineLifeSearch();
  let revision = 0;
  return {
    search(request: WorkerRequest): WorkerResponse {
      if (request.snapshot && request.revision > revision) {
        try {
          index.reconcile(request.snapshot.entries, request.snapshot.contexts);
          revision = request.revision;
        } catch {
          index.clear();
          revision = 0;
          throw new Error("LIFE index update failed");
        }
      }
      if (request.revision !== revision || !revision) {
        throw new Error("LIFE snapshot unavailable");
      }
      return { revision, hits: index.search(request.query) };
    },
  };
}

export type WorkerEngine = ReturnType<typeof createWorkerEngine>;
