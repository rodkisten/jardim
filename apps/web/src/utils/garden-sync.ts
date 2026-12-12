import Dexie, { type Table } from "dexie";
import { canonical } from "./cloud-sync-equality";
import {
  enqueueSync,
  syncDB,
  type GardenSaved,
  type GardenValues,
  type Mutation,
} from "./cloud-sync";

export const gardenCollection = "garden_interactions" as const;
export {
  validGardenInteractionKey as validGardenKey,
  GardenInteractionPayload as gardenPayload,
} from "@rodkisten/jardim-contracts";
import {
  validGardenInteractionKey as validGardenKey,
  GardenInteractionPayload as gardenPayload,
  GardenInteractionValues as valueSchema,
} from "@rodkisten/jardim-contracts";

class LegacyGardenDB extends Dexie {
  blocks!: Table<GardenSaved, string>;
  constructor() {
    super("jardim-garden-ui");
    this.version(1).stores({ blocks: "key" });
  }
}
export const legacyGardenDB = new LegacyGardenDB();

// Copy rather than delete legacy data. The new row (including a tombstone) always wins.
export async function migrateGardenState(key?: string) {
  const rows = key
    ? [await legacyGardenDB.blocks.get(key)]
    : await legacyGardenDB.blocks.toArray();
  await syncDB.transaction("rw", syncDB.garden, async () => {
    for (const row of rows) {
      if (
        row &&
        validGardenKey(row.key) &&
        valueSchema.safeParse(row.values).success &&
        !(await syncDB.garden.get(row.key))
      ) {
        await syncDB.garden.add(row);
      }
    }
  });
}

export function planGarden(
  local: GardenSaved | undefined,
  baseline:
    | { payload: unknown; revision: string; deleted: boolean }
    | undefined,
  remote: { payload: unknown; revision: string; deleted: boolean } | undefined,
) {
  if (!remote) return local?.values && !baseline ? "stage" : "skip";
  if (baseline && BigInt(remote.revision) < BigInt(baseline.revision))
    return "skip";
  if (!remote.deleted && !gardenPayload.safeParse(remote.payload).success)
    return "skip";
  const localPayload = local?.values == null ? null : { values: local.values };
  if (
    !local ||
    canonical(localPayload) === canonical(remote.payload) ||
    (baseline && canonical(localPayload) === canonical(baseline.payload))
  )
    return "adopt";
  return "stage";
}

export function gardenMutation(
  key: string,
  values: GardenValues,
  revision: number,
): Mutation {
  return {
    collection: gardenCollection,
    id: key,
    expectedRevision: revision,
    deleted: false,
    payload: { values },
  };
}

export function gardenFits(mutation: Mutation) {
  // The API limits the entire request, including the idempotency key.
  return (
    new TextEncoder().encode(
      JSON.stringify({
        ...mutation,
        mutationId: "00000000-0000-4000-8000-000000000000",
      }),
    ).length <= 65536
  );
}

export async function reconcileGardenState(allowed: () => boolean) {
  if (!allowed() || !navigator.locks) return;
  await migrateGardenState();
  await navigator.locks.request("jardim-cloud-sync", async () => {
    const remoteRows = await syncDB.remote
      .where("collection")
      .equals(gardenCollection)
      .toArray();
    const keys = new Set([
      ...remoteRows.map((r) => r.id),
      ...(await syncDB.garden.toCollection().primaryKeys()),
    ]);
    for (const key of keys) {
      if (!allowed()) return;
      if (!validGardenKey(key)) continue;
      await syncDB.transaction(
        "rw",
        syncDB.garden,
        syncDB.remote,
        syncDB.baseline,
        syncDB.outbox,
        async () => {
          if (
            !allowed() ||
            (await syncDB.outbox
              .where("[collection+id]")
              .equals([gardenCollection, key])
              .count())
          )
            return;
          const local = await syncDB.garden.get(key);
          const baseline = await syncDB.baseline.get([gardenCollection, key]);
          const remote = await syncDB.remote.get([gardenCollection, key]);
          const decision = planGarden(local, baseline, remote);
          if (decision === "adopt" && remote) {
            const parsed = gardenPayload.safeParse(remote.payload);
            if (!remote.deleted && !parsed.success) return;
            await syncDB.garden.put({
              key,
              values: remote.deleted ? null : parsed.data!.values,
            });
            await syncDB.baseline.put(remote);
          } else if (decision === "stage" && local?.values) {
            const revision = Number(baseline?.revision ?? 0);
            const mutation = gardenMutation(key, local.values, revision);
            // Unknown/divergent history uses its original baseline (or 0), so CAS surfaces a conflict.
            if (Number.isSafeInteger(revision) && gardenFits(mutation))
              await enqueueSync(mutation);
          }
        },
      );
    }
  });
}
