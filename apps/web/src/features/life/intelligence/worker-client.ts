import { wrap } from "comlink";
import type { LifeContext, LifeEntry } from "@rodkisten/jardim-contracts/life";
import {
  type WorkerEngine,
  type WorkerRequest,
  type WorkerResponse,
} from "./worker-engine";
import { searchSnapshot } from "./search-snapshot";

type SnapshotRefs = {
  entries: readonly LifeEntry[];
  contexts: readonly LifeContext[];
};

export interface SearchTransport {
  search(request: WorkerRequest): Promise<WorkerResponse>;
  close(): void;
}

export function openSearchTransport(
  worker = new Worker(new URL("./search.worker.ts", import.meta.url), {
    type: "module",
  }),
): SearchTransport & {
  runtime(command: unknown): ReturnType<WorkerEngine["runtime"]>;
  artifact(command: unknown): ReturnType<WorkerEngine["artifact"]>;
} {
  const remote = wrap<WorkerEngine>(worker);
  const abort = new AbortController();
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    abort.abort();
    worker.terminate();
  };
  worker.addEventListener("error", close);
  worker.addEventListener("messageerror", close);

  function request<T>(operation: () => Promise<T>, closeOnError = true) {
    return new Promise<T>((resolve, reject) => {
      if (closed) {
        reject(new Error("LIFE worker closed"));
        return;
      }
      const fail = () => {
        cleanup();
        reject(new Error("LIFE worker unavailable"));
      };
      const timer = setTimeout(close, 15000);
      const cleanup = () => {
        clearTimeout(timer);
        abort.signal.removeEventListener("abort", fail);
      };
      abort.signal.addEventListener("abort", fail, { once: true });
      Promise.resolve()
        .then(operation)
        .then(
          (response) => {
            cleanup();
            resolve(response);
          },
          () => {
            cleanup();
            if (closeOnError) close();
            reject(new Error("LIFE worker request failed"));
          },
        );
    });
  }

  return {
    search(input) {
      return request(() => remote.search(input));
    },
    artifact(command) {
      return request<Awaited<ReturnType<WorkerEngine["artifact"]>>>(
        () => remote.artifact(command),
        false,
      );
    },
    runtime(command) {
      return request<Awaited<ReturnType<WorkerEngine["runtime"]>>>(
        () => remote.runtime(command),
        false,
      );
    },
    close() {
      close();
    },
  };
}

// A client belongs to one mounted private view. A newer request invalidates
// every preceding response, even when the snapshot itself did not change.
export class OfflineSearchClient {
  private revision = 0;
  private sequence = 0;
  private snapshot?: SnapshotRefs;
  private closed = false;

  constructor(private readonly transport: SearchTransport) {}

  async search(
    entries: readonly LifeEntry[],
    contexts: readonly LifeContext[],
    query: WorkerRequest["query"],
  ) {
    if (this.closed) return undefined;
    const sequence = ++this.sequence;
    const changed =
      this.snapshot?.entries !== entries ||
      this.snapshot?.contexts !== contexts;
    const snapshot = changed ? searchSnapshot(entries, contexts) : undefined;
    if (changed) {
      this.revision++;
      this.snapshot = { entries, contexts };
    }
    const revision = this.revision;
    try {
      const response = await this.transport.search({
        revision,
        snapshot,
        query,
      });
      if (this.closed || sequence !== this.sequence) return undefined;
      if (response.revision !== revision)
        throw new Error("LIFE stale snapshot");
      return response.hits;
    } catch {
      if (this.closed || sequence !== this.sequence) return undefined;
      this.close();
      throw new Error("LIFE search unavailable");
    }
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    this.snapshot = undefined;
    this.sequence++;
    this.transport.close();
  }
}
