import { describe, expect, it } from "vitest";
import type { LifeEntry } from "@rodkisten/jardim-contracts/life";
import {
  OfflineSearchClient,
  type SearchTransport,
} from "../apps/web/src/features/life/intelligence/worker-client";
import {
  createWorkerEngine,
  type WorkerResponse,
} from "../apps/web/src/features/life/intelligence/worker-engine";
import { searchSnapshot } from "../apps/web/src/features/life/intelligence/search-snapshot";

const id = "00000000-0000-4000-8000-000000000001";
const entries: LifeEntry[] = [
  {
    id,
    kind: "event",
    title: "Viagem",
    original: "São Paulo",
    narrative: "",
    temporal: { precision: "unknown", value: "", end: "", approximate: false },
    createdAt: 0,
    updatedAt: 0,
  },
];
const contexts: [] = [];
const query = { text: "sao", limit: 10 };

function deferred() {
  let resolve!: (value: WorkerResponse) => void;
  const promise = new Promise<WorkerResponse>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("LIFE worker isolation", () => {
  it("rejects outdated snapshots and isolates independent engines", () => {
    const a = createWorkerEngine();
    const b = createWorkerEngine();
    const snapshot = searchSnapshot(entries, []);
    expect(a.search({ revision: 1, snapshot, query }).hits).toHaveLength(1);
    expect(() => b.search({ revision: 1, query })).toThrow();
    expect(
      a.search({ revision: 2, snapshot: searchSnapshot([], []), query }).hits,
    ).toEqual([]);
    expect(() => a.search({ revision: 1, snapshot, query })).toThrow();
  });

  it("sends a snapshot only when the source changes and drops obsolete replies", async () => {
    const first = deferred();
    const second = deferred();
    const requests: Parameters<SearchTransport["search"]>[0][] = [];
    const client = new OfflineSearchClient({
      search(request) {
        requests.push(request);
        return requests.length === 1 ? first.promise : second.promise;
      },
      close() {},
    });
    const a = client.search(entries, contexts, query);
    const b = client.search(entries, contexts, { ...query, text: "viagem" });
    expect(requests[0]?.snapshot?.entries[0]).not.toHaveProperty("createdAt");
    expect(requests[1]?.snapshot).toBeUndefined();
    second.resolve({ revision: 1, hits: [] });
    expect(await b).toEqual([]);
    first.resolve({ revision: 1, hits: [] });
    expect(await a).toBeUndefined();
    client.close();
  });

  it("discards outstanding results after the view closes", async () => {
    const pending = deferred();
    let closed = false;
    const client = new OfflineSearchClient({
      search: () => pending.promise,
      close: () => {
        closed = true;
      },
    });
    const result = client.search(entries, [], query);
    client.close();
    pending.resolve({ revision: 1, hits: [] });
    expect(await result).toBeUndefined();
    expect(closed).toBe(true);
    expect(await client.search(entries, [], query)).toBeUndefined();
  });

  it("fails closed on mismatched revisions", async () => {
    let closed = false;
    const client = new OfflineSearchClient({
      search: async () => ({ revision: 99, hits: [] }),
      close: () => {
        closed = true;
      },
    });
    await expect(client.search(entries, [], query)).rejects.toThrow();
    expect(closed).toBe(true);
  });
});
