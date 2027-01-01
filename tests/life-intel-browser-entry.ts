import type { LifeEntry } from "@rodkisten/jardim-contracts/life";
import {
  OfflineSearchClient,
  openSearchTransport,
} from "../apps/web/src/features/life/intelligence/worker-client";

async function runtimeSmoke() {
  const remote = openSearchTransport(
    new Worker("/search-worker.js", { type: "module" }),
  );
  try {
    const initial = await remote.runtime({ action: "status" });
    const evidence = {
      entryId: "00000000-0000-4000-8000-000000000001",
      fingerprint: "v1:0123456789abcdef",
      source: "title",
      path: "title",
      offset: 0,
      text: "Viagem",
    };
    await remote.runtime({
      action: "enable",
      consent: "synthetic-only",
      modelId: "life-synthetic-concepts",
    });
    const first = await remote.runtime({ action: "submit", evidence });
    const second = await remote.runtime({ action: "submit", evidence });
    const revoked = await remote.runtime({ action: "revoke" });
    return {
      initial: initial.kind === "status" && initial.state,
      wasm: initial.kind === "status" && initial.capabilities.wasm,
      first: first.kind === "embedding" && first.values[0],
      cached: second.kind === "embedding" && second.cached,
      revoked: revoked.kind === "status" && revoked.state,
      entries: revoked.kind === "status" && revoked.cache.entries,
    };
  } finally {
    remote.close();
  }
}

async function artifactSmoke() {
  const remote = openSearchTransport(
    new Worker("/search-worker.js", { type: "module" }),
  );
  try {
    const initial = await remote.artifact({ action: "status" });
    const readiness = await remote.artifact({ action: "readiness" });
    const acquired = await remote.artifact({
      action: "acquire",
      consent: "fixture-only",
    });
    const cached = await remote.artifact({
      action: "acquire",
      consent: "fixture-only",
    });
    const evaluation = await remote.artifact({ action: "evaluate" });
    const expanded = await remote.artifact({ action: "evaluate-expanded" });
    const revoked = await remote.artifact({ action: "revoke" });
    return {
      initial: initial.kind === "status" && initial.ready,
      realBlocked:
        readiness.kind === "readiness" &&
        readiness.plan.activation === "blocked",
      expandedQueries:
        expanded.kind === "expanded-evaluation" && expanded.queries,
      expandedBlocked:
        expanded.kind === "expanded-evaluation" &&
        expanded.activation === "blocked",
      bytes: acquired.kind === "acquisition" && acquired.bytes,
      cached: cached.kind === "acquisition" && cached.cached,
      pass: evaluation.kind === "evaluation" && evaluation.report.pass,
      activation:
        evaluation.kind === "evaluation" && evaluation.report.activation,
      revoked: revoked.kind === "status" && revoked.bytes,
    };
  } finally {
    remote.close();
  }
}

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
      runtime: await runtimeSmoke(),
      artifacts: await artifactSmoke(),
    };
  } finally {
    first.close();
    second.close();
  }
}
