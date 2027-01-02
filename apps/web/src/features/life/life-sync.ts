import {
  enqueueSync,
  flushSync,
  syncDB,
  type Remote,
} from "../../utils/cloud-sync";
import { canonical } from "../../utils/cloud-sync-equality";
import {
  reconcilePageSet,
  syncStatus,
} from "../../utils/cloud-sync-orchestrator";
import { lifeDB, type LifeIntent } from "./store";
import { uploadLifeAsset } from "./life-upload";
import { hydrateLife } from "./life-hydration";
import { recoverLifeResolutions } from "./life-conflicts";
import {
  intentKey,
  lifeCollections,
  readLifePayload,
  retireIntent,
  sameLifePayload,
  withLifeRecords,
  type LifeCollection,
} from "./life-records";

async function hasPending(intent: LifeIntent) {
  return Boolean(
    await syncDB.outbox
      .where("[collection+id]")
      .equals(intentKey(intent))
      .count(),
  );
}

async function seedIntent(collection: LifeCollection, id: string) {
  const db = lifeDB();
  const baseline = await syncDB.baseline.get([collection, id]);
  await withLifeRecords(async () => {
    if (await db.intents.get([collection, id])) return;
    const payload = await readLifePayload(collection, id);
    if (!payload || (baseline && sameLifePayload(baseline, payload))) return;
    await db.intents.add({
      collection,
      id,
      token: crypto.randomUUID(),
      deleted: false,
    });
  });
}

/** Recover records written before the durable LIFE journal existed. */
async function seedLegacyIntents() {
  const db = lifeDB();
  for (const id of await db.entries.toCollection().primaryKeys())
    await seedIntent("life_entries", id);
  for (const id of await db.contexts.toCollection().primaryKeys())
    await seedIntent("life_contexts", id);
  for (const id of await db.assets.toCollection().primaryKeys())
    await seedIntent("life_assets", id);
}

async function settleIntent(intent: LifeIntent) {
  if (await hasPending(intent)) return false;
  const key = intentKey(intent);
  const remote = await syncDB.remote.get(key);
  if (!remote) return false;
  const payload = intent.deleted
    ? null
    : await readLifePayload(intent.collection, intent.id);
  if (!intent.deleted && !payload) return false;
  if (!sameLifePayload(remote, payload)) return false;
  // Store the known matching revision before clearing the local delivery intent.
  await syncDB.baseline.put(remote);
  return retireIntent(intent);
}

/** Unknown or advanced remote revisions require explicit conflict resolution. */
function needsResolution(remote?: Remote, baseline?: Remote) {
  if (remote?.deleted) return true;
  if (!remote) return Boolean(baseline);
  return !baseline || canonical(remote) !== canonical(baseline);
}

async function deliveryPayload(intent: LifeIntent, conflict: boolean, allowed: () => boolean) {
  if (intent.deleted) return null;
  const payload = await readLifePayload(intent.collection, intent.id);
  if (!payload) return undefined;
  if (intent.collection !== "life_assets" || conflict) return payload;
  const asset = await lifeDB().assets.get(intent.id);
  return asset && allowed() ? uploadLifeAsset(asset, intent, allowed) : undefined;
}

function expectedRevision(remote?: Remote, baseline?: Remote) {
  return Number(baseline?.revision ?? remote?.revision ?? 0);
}

async function stageIntent(intent: LifeIntent, allowed: () => boolean) {
  if (!allowed()) return;
  if ((await hasPending(intent)) || (await settleIntent(intent))) return;
  const key = intentKey(intent);
  const remote = await syncDB.remote.get(key);
  const baseline = await syncDB.baseline.get(key);
  const conflict = needsResolution(remote, baseline);
  const payload = await deliveryPayload(intent, conflict, allowed);
  if (payload === undefined || !allowed()) return;
  if ((await lifeDB().intents.get(key))?.token !== intent.token) return;
  await enqueueSync(
    {
      collection: intent.collection,
      id: intent.id,
      expectedRevision: expectedRevision(remote, baseline),
      deleted: intent.deleted,
      payload,
    },
    { key: intent.token, conflict },
  );
}

async function stageLife(allowed: () => boolean) {
  const db = lifeDB();
  if (!allowed()) return 1;
  await seedLegacyIntents();
  let incomplete = 0;
  for (const collection of lifeCollections) {
    const intents = await db.intents
      .where("collection")
      .equals(collection)
      .toArray();
    for (const intent of intents) {
      if (!allowed()) return incomplete + 1;
      try {
        await stageIntent(intent, allowed);
      } catch {
        incomplete++;
      }
    }
  }
  return incomplete;
}

/** Durable queue view: include entries staged in either IndexedDB, without double counting. */
export async function lifeQueueState() {
  const [intents, outbox] = await Promise.all([
    lifeDB().intents.toArray(),
    syncDB.outbox.filter((item) => item.collection.startsWith("life_")).toArray(),
  ]);
  const identity = (item: { collection: string; id: string }) => JSON.stringify([item.collection, item.id]);
  const staged = new Set(outbox.map(identity));
  const keys = new Set([...intents, ...outbox].map(identity));
  const conflicts = new Set(outbox.filter((item) => item.state !== "pending").map(identity));
  const unstaged = intents.filter((item) => !staged.has(identity(item)));
  const retryable = outbox.filter((item) => item.state === "pending" && !conflicts.has(identity(item)));
  const nextAt = retryable.reduce<number | undefined>((earliest, item) =>
    earliest === undefined ? item.nextAt : Math.min(earliest, item.nextAt), undefined);
  const signature = JSON.stringify([
    unstaged.map((item) => item.token).sort(),
    retryable.map((item) => [item.key, item.nextAt]).sort(([a], [b]) => String(a).localeCompare(String(b))),
  ]);
  return { pending: keys.size, conflicts: conflicts.size, unstaged: unstaged.length, nextAt, signature };
}

export async function syncLife(allowed: () => boolean = () => true) {
  if (!navigator.locks) throw new Error("Sincronização indisponível.");
  return navigator.locks.request("jardim-life-sync", async () => {
    if (!allowed() || !(await syncStatus()).ready || !allowed())
      throw new Error("Banco remoto indisponível.");
    for (const collection of lifeCollections) {
      if (!(await reconcilePageSet(collection, allowed)))
        throw new Error("Leitura remota incompleta.");
    }
    const incomplete = await navigator.locks.request(
      "jardim-cloud-sync",
      async () => {
        if (!allowed()) return 1;
        await recoverLifeResolutions();
        const hydration = await hydrateLife(allowed);
        return hydration + (await stageLife(allowed));
      },
    );
    const result = await flushSync(allowed, "life");
    await navigator.locks.request("jardim-cloud-sync", async () => {
      for (const intent of await lifeDB().intents.toArray()) {
        await settleIntent(intent);
      }
    });
    const { pending, conflicts } = await lifeQueueState();
    return { ...result, conflicts, pending, incomplete };
  });
}
