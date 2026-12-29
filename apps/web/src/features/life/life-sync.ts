import {
  entrySchema,
  contextSchema,
  lifeAssetMetadata,
} from "@rodkisten/jardim-contracts/life";
import {
  enqueueSync,
  flushSync,
  syncDB,
  type Collection,
} from "../../utils/cloud-sync";
import { canonical } from "../../utils/cloud-sync-equality";
import {
  reconcilePageSet,
  syncStatus,
} from "../../utils/cloud-sync-orchestrator";
import { lifeDB } from "./store";
import { uploadLifeAsset } from "./life-upload";
import { hydrateLife } from "./life-hydration";

type LifeCollection = Extract<
  Collection,
  "life_entries" | "life_contexts" | "life_assets"
>;

async function stage(
  collection: LifeCollection,
  payload: Record<string, unknown> & { id: string },
) {
  const id = payload.id;
  const pending = await syncDB.outbox
    .where("[collection+id]")
    .equals([collection, id])
    .count();
  if (pending) return;
  const remote = await syncDB.remote.get([collection, id]);
  if (remote?.deleted)
    throw new Error("Registro excluído remotamente. Dados locais preservados.");
  if (remote && canonical(remote.payload) === canonical(payload)) return;
  const baseline = await syncDB.baseline.get([collection, id]);
  if (remote && (!baseline || canonical(remote) !== canonical(baseline)))
    throw new Error("Conflito remoto. Dados locais preservados.");
  await enqueueSync({
    collection,
    id,
    expectedRevision: Number(remote?.revision ?? 0),
    deleted: false,
    payload,
  });
}

async function acknowledgeIntents() {
  const db = lifeDB();
  for (const intent of await db.intents.toArray()) {
    if (!intent.deleted) continue;
    const key = [intent.collection, intent.id] as const;
    const remote = await syncDB.remote.get([...key]);
    if (!remote?.deleted) continue;
    await db.transaction("rw", db.intents, async () => {
      const current = await db.intents.get([...key]);
      if (current?.token === intent.token) {
        await db.intents.delete([...key]);
      }
    });
  }
}

async function stageDeletions() {
  const db = lifeDB();
  for (const intent of await db.intents.toArray()) {
    if (!intent.deleted) continue;
    const key = [intent.collection, intent.id] as const;
    const pending = await syncDB.outbox
      .where("[collection+id]")
      .equals([...key])
      .count();
    if (pending) continue;
    const remote = await syncDB.remote.get([...key]);
    if (!remote || remote.deleted) continue;
    const baseline = await syncDB.baseline.get([...key]);
    if (!baseline || canonical(remote) !== canonical(baseline))
      throw new Error("Conflito de exclusão. Intenção local preservada.");
    await enqueueSync({
      collection: intent.collection,
      id: intent.id,
      expectedRevision: Number(remote.revision),
      deleted: true,
      payload: null,
    });
  }
}

async function stageLife() {
  const db = lifeDB();
  for (const entry of await db.entries.toArray())
    await stage("life_entries", entrySchema.parse(entry));
  for (const context of await db.contexts.toArray())
    await stage("life_contexts", contextSchema.parse(context));
  for (const asset of await db.assets.toArray()) {
    const metadata = lifeAssetMetadata.parse(asset);
    await uploadLifeAsset(asset);
    await stage("life_assets", metadata);
  }
}

export async function syncLife() {
  if (!navigator.locks) throw new Error("Sincronização indisponível.");
  return navigator.locks.request("jardim-life-sync", async () => {
    if (!(await syncStatus()).ready)
      throw new Error("Banco remoto indisponível.");
    for (const collection of [
      "life_entries",
      "life_contexts",
      "life_assets",
    ] as const) {
      if (!(await reconcilePageSet(collection)))
        throw new Error("Leitura remota incompleta.");
    }
    await navigator.locks.request("jardim-cloud-sync", async () => {
      await hydrateLife();
      await stageDeletions();
      await stageLife();
    });
    const result = await flushSync(() => true, "life");
    await acknowledgeIntents();
    const pending = await syncDB.outbox
      .filter((item) => item.collection.startsWith("life_"))
      .count();
    return { ...result, pending };
  });
}
