import type { LifeEntry } from "@rodkisten/jardim-contracts/life";
import {
  OfflineSearchClient,
  openSearchTransport,
} from "../apps/web/src/features/life/intelligence/worker-client";

export async function run() {
  const open = () =>
    new OfflineSearchClient(
      openSearchTransport(new Worker("/search-worker.js", { type: "module" })),
    );
  const first = open();
  const second = open();
  const entries: LifeEntry[] = [
    {
      id: "00000000-0000-4000-8000-000000000001",
      kind: "event",
      title: "São Paulo",
      original: "Viagem",
      narrative: "",
      temporal: {
        precision: "unknown",
        value: "",
        end: "",
        approximate: false,
      },
      createdAt: 0,
      updatedAt: 0,
    },
  ];
  const query = { text: "sao paulo", limit: 10 };
  try {
    const initial = await first.search(entries, [], query);
    const isolated = await second.search([], [], query);
    const old = first.search(entries, [], query);
    const fresh = first.search([], [], query);
    const [stale, removed] = await Promise.all([old, fresh]);
    const restored = await first.search(entries, [], query);
    const hybrid = await first.search(entries, [], {
      text: "voyage",
      limit: 10,
      mode: "synthetic-hybrid",
    });
    const hybridRemoved = await first.search([], [], {
      text: "voyage",
      limit: 10,
      mode: "synthetic-hybrid",
    });
    const pending = first.search(entries, [], query);
    first.close();
    return {
      initial: initial?.length,
      isolated: isolated?.length,
      stale: stale === undefined,
      removed: removed?.length,
      restored: restored?.length,
      closed: (await pending) === undefined,
      hybrid: hybrid?.[0]?.mode,
      hybridEvidence: hybrid?.[0]?.evidence[0]?.text,
      hybridRemoved: hybridRemoved?.length,
    };
  } finally {
    first.close();
    second.close();
  }
}
