import { OfflineLifeSearch, type OfflineHit } from "./offline-search";
import type { SearchSnapshot } from "./search-snapshot";
import { LocalModelRuntime } from "./runtime-controller";
import { ArtifactWorker } from "./artifact-worker";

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
  const runtime = new LocalModelRuntime();
  const artifacts = new ArtifactWorker();
  let revision = 0;
  return {
    artifact(command: unknown) {
      return artifacts.dispatch(command);
    },
    runtime(command: unknown) {
      return runtime.dispatch(command);
    },
    search(request: WorkerRequest): WorkerResponse {
      if (request.snapshot && request.revision > revision) {
        // Snapshot replacement revokes the experimental runtime session.
        runtime.revoke();
        artifacts.revoke();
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
