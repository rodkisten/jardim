import { gardenSyncEnabled } from "./garden-sync-consent";
import { matchesAcknowledgement } from "./cloud-sync-equality";
import Dexie, { type Table } from "dexie";
import { z } from "zod";
export const collections = [
  "astro_profiles",
  "oracle_prompts",
  "oracle_history",
  "music_listening",
  "music_checkpoints",
  "composer_drafts",
  "garden_interactions",
  "life_entries",
  "life_contexts",
  "life_assets",
] as const;
export type Collection = (typeof collections)[number];
export type Mutation = {
  collection: Collection;
  id: string;
  expectedRevision: number;
  deleted: boolean;
  payload: Record<string, unknown> | null;
};
type Pending = Mutation & {
  key: string;
  state: "pending" | "conflict" | "paused";
  attempts: number;
  nextAt: number;
};
const remoteRecord = z.object({
  id: z.string(),
  revision: z.string().regex(/^[1-9][0-9]*$/),
  deleted: z.boolean(),
  payload: z.record(z.string(), z.unknown()).nullable(),
  updated_at: z.string(),
});
const pageSchema = z.object({
  records: z.array(remoteRecord),
  nextAfterId: z.string().nullable(),
});
export type Remote = z.infer<typeof remoteRecord> & { collection: Collection };
export type GardenValues = Record<string, string | number | boolean>;
export type GardenSaved = { key: string; values: GardenValues | null };
class SyncDB extends Dexie {
  garden!: Table<GardenSaved, string>;
  outbox!: Table<Pending, string>;
  remote!: Table<Remote, [Collection, string]>;
  archive!: Table<Pending & { archivedAt: number }, string>;
  cursors!: Table<{ collection: Collection; afterId: string }, Collection>;
  baseline!: Table<Remote, [Collection, string]>;
  constructor() {
    super("jardim-cloud-sync");
    this.version(1).stores({
      outbox: "key,state,nextAt,[collection+id]",
      remote: "[collection+id],collection",
    });
    this.version(2).stores({ archive: "key,archivedAt,[collection+id]" });
    this.version(3).stores({ baseline: "[collection+id],collection" });
    this.version(4).stores({ cursors: "collection" });
    this.version(5).stores({ garden: "key" });
  }
}
export const syncDB = new SyncDB();
export async function enqueueSync(
  mutation: Mutation,
  delivery?: { key: string; conflict?: boolean },
) {
  if (
    !Number.isSafeInteger(mutation.expectedRevision) ||
    mutation.expectedRevision < 0
  )
    throw new Error("Invalid revision");
  if (mutation.deleted !== (mutation.payload === null))
    throw new Error("Invalid payload");
  if (new TextEncoder().encode(JSON.stringify(mutation)).length > 65536)
    throw new Error("Mutation too large");
  if (delivery && !z.uuid().safeParse(delivery.key).success)
    throw new Error("Invalid mutation identity");
  await syncDB.outbox.add({
    ...mutation,
    key: delivery?.key ?? crypto.randomUUID(),
    state: delivery?.conflict ? "conflict" : "pending",
    attempts: 0,
    nextAt: Date.now(),
  });
}
async function request(path: string, init?: RequestInit) {
  return fetch("/v2/cloud-sync/" + path, {
    ...init,
    credentials: "same-origin",
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
}
export function retryDelay(attempts: number) {
  return Math.min(300000, 1000 * 2 ** Math.min(attempts, 8));
}
export async function flushSync(
  allowed: () => boolean = () => true,
  scope: "general" | "life" = "general",
) {
  if (!navigator.locks) return { sent: 0, conflicts: 0, unavailable: true };
  return navigator.locks.request("jardim-cloud-sync", async () => {
    let sent = 0,
      conflicts = 0;
    const pending = await syncDB.outbox.toArray();
    const blocked = new Set<string>();
    for (const item of pending.sort((a, b) => a.nextAt - b.nextAt)) {
      const identity = JSON.stringify([item.collection, item.id]);
      if (item.state !== "pending") blocked.add(identity);
    }
    for (const item of pending
      .filter(
        (item) =>
          item.state === "pending" &&
          item.collection.startsWith("life_") === (scope === "life") &&
          item.nextAt <= Date.now() &&
          (item.collection !== "garden_interactions" || gardenSyncEnabled()),
      )
      .slice(0, 100)) {
      const identity = JSON.stringify([item.collection, item.id]);
      if (
        blocked.has(identity) ||
        (item.collection === "garden_interactions" && !gardenSyncEnabled())
      )
        continue;
      blocked.add(identity);
      if (!allowed()) break;
      const { collection, id, expectedRevision, deleted, payload } = item;
      try {
        const response = await request("push", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mutationId: item.key,
            collection,
            id,
            expectedRevision,
            deleted,
            payload,
          }),
        });
        let result: { record: z.infer<typeof remoteRecord> };
        if (response.status === 409) {
          // A matching previously pulled revision establishes convergence at that revision,
          // not request identity or the latest server state.
          const cached = await syncDB.remote.get([collection, id]);
          if (!cached || !matchesAcknowledgement(item, cached)) {
            await syncDB.outbox.update(item.key, { state: "conflict" });
            conflicts++;
            continue;
          }
          // The cache was populated by a prior pull; CAS still protects later writes.
          result = { record: cached };
        } else {
          if (!response.ok) throw new Error("Sync unavailable");
          result = z
            .object({ record: remoteRecord })
            .parse(await response.json());
        }
        if (
          result.record.id !== id ||
          !matchesAcknowledgement(item, result.record)
        )
          throw new Error("Unexpected acknowledgement");
        await syncDB.transaction(
          "rw",
          syncDB.outbox,
          syncDB.remote,
          syncDB.baseline,
          async () => {
            const remote = await syncDB.remote.get([collection, id]);
            const baseline = await syncDB.baseline.get([collection, id]);
            if (
              !remote ||
              BigInt(result.record.revision) >= BigInt(remote.revision)
            ) {
              await syncDB.remote.put({ ...result.record, collection });
            }
            if (
              !baseline ||
              BigInt(result.record.revision) >= BigInt(baseline.revision)
            ) {
              await syncDB.baseline.put({ ...result.record, collection });
            }
            await syncDB.outbox.delete(item.key);
          },
        );
        sent++;
      } catch {
        await syncDB.outbox.update(item.key, {
          attempts: item.attempts + 1,
          nextAt: Date.now() + retryDelay(item.attempts),
        });
        break;
      }
    }
    return { sent, conflicts, unavailable: false };
  });
}
/** Authenticated, read-only page; does not touch the cache or delivery journal. */
export async function readSyncPage(collection: Collection, afterId = "") {
  const response = await request(
    "pull?" + new URLSearchParams({ collection, afterId, limit: "50" }),
  );
  if (!response.ok) throw new Error("Sync unavailable");
  const page = pageSchema.parse(await response.json());
  if (page.nextAfterId === afterId) throw new Error("Invalid cursor");
  return page;
}

export async function pullSync(
  collection: Collection,
  afterId = "",
  checkpoint = false,
) {
  const page = await readSyncPage(collection, afterId);
  await syncDB.transaction("rw", syncDB.remote, syncDB.cursors, async () => {
    for (const record of page.records) {
      const previous = await syncDB.remote.get([collection, record.id]);
      if (!previous || BigInt(record.revision) >= BigInt(previous.revision))
        await syncDB.remote.put({ ...record, collection });
    }
    if (checkpoint) {
      if (page.nextAfterId === null) await syncDB.cursors.delete(collection);
      else await syncDB.cursors.put({ collection, afterId: page.nextAfterId });
    }
  });
  return page.nextAfterId;
}

/** Explicit remote deletion; never infer deletion from an absent local row. */
export async function stageCloudDeletion(
  collection: "astro_profiles" | "oracle_prompts",
  id: string,
) {
  if (!navigator.locks) throw new Error("Lock unavailable");
  return navigator.locks.request("jardim-cloud-sync", async () => {
    const baseline = await syncDB.baseline.get([collection, id]);
    if (
      !baseline ||
      baseline.deleted ||
      (await syncDB.outbox
        .where("[collection+id]")
        .equals([collection, id])
        .count())
    )
      throw new Error("Record unavailable or queued");
    await enqueueSync({
      collection,
      id,
      expectedRevision: Number(baseline.revision),
      deleted: true,
      payload: null,
    });
  });
}
