import Dexie, { type EntityTable } from "dexie";
import { GardenDB } from "@rodkisten/jardim-local-db";
import { entrySchema, type LifeEntry } from "@rodkisten/jardim-contracts/life";
export { entrySchema, type LifeEntry } from "@rodkisten/jardim-contracts/life";
import { type LifeAsset } from "./asset-domain";
import { type LifeContext, contextSchema } from "./context-domain";
import type { Remote } from "../../utils/cloud-sync";
import { canonical } from "../../utils/cloud-sync-equality";

export class LifeDemoDB extends Dexie {
  entries!: EntityTable<LifeEntry, "id">;
  contexts!: EntityTable<LifeContext, "id">;
  assets!: EntityTable<LifeAsset, "id">;

  constructor() {
    super("jardim-life-synthetic-alpha");
    this.version(1).stores({ entries: "id,kind,createdAt" });
    this.version(2).stores({ contexts: "id,kind,name,personId" });
    this.version(3).stores({ assets: "id,entryId,kind,createdAt" });
  }
}

export type LifeIntent = {
  collection: "life_entries" | "life_contexts" | "life_assets";
  id: string;
  token: string;
  deleted: boolean;
  verified?: { primary?: string; original?: string };
};

export type LifeVersion = {
  id: string;
  collection: LifeIntent["collection"];
  recordId: string;
  entryId?: string;
  createdAt: number;
  reason: "edit" | "delete" | "hydration" | "conflict-local" | "conflict-remote" | "legacy-recovery";
  snapshot: LifeEntry | LifeContext | LifeAsset | Record<string, unknown> | null;
  revision?: string;
  remoteOnly?: boolean;
  recoveryHashes?: { primary: string; original?: string };
};

export type LifeResolution = {
  collection: LifeIntent["collection"];
  id: string;
  token: string;
  keys: string[];
  remote: Remote;
};

export function lifeVersion(
  collection: LifeIntent["collection"],
  recordId: string,
  reason: LifeVersion["reason"],
  snapshot: LifeVersion["snapshot"],
  extra: Pick<LifeVersion, "revision" | "remoteOnly" | "recoveryHashes"> = {},
): LifeVersion {
  return {
    id: crypto.randomUUID(),
    collection,
    recordId,
    entryId: collection === "life_entries" ? recordId :
      snapshot && "entryId" in snapshot && typeof snapshot.entryId === "string"
        ? snapshot.entryId : undefined,
    createdAt: Date.now(),
    reason,
    snapshot,
    ...extra,
  };
}

let instance: GardenDB | undefined;

export function lifeDB() {
  const db = (instance ??= new GardenDB());
  return {
    entries: db.table<LifeEntry, string>("lifeEntries"),
    contexts: db.table<LifeContext, string>("lifeContexts"),
    assets: db.table<LifeAsset, string>("lifeAssets"),
    intents: db.table<LifeIntent, [LifeIntent["collection"], string]>(
      "lifeIntents",
    ),
    versions: db.table<LifeVersion, string>("lifeVersions"),
    resolutions: db.table<LifeResolution, [LifeIntent["collection"], string]>("lifeResolutions"),
    meta: db.table<{ key: string; value: number }, string>("meta"),
    transaction: db.transaction.bind(db),
  };
}

export async function migrateLife() {
  const db = lifeDB();
  // Do not reopen the legacy database after a committed migration. Safari may
  // fail to open an obsolete disk store even while the current database works.
  if (await db.meta.get("life-migration-v1")) return;
  const legacy = new LifeDemoDB();
  try {
    const [entries, contexts, assets] = await legacy.transaction(
      "r",
      legacy.entries,
      legacy.contexts,
      legacy.assets,
      () =>
        Promise.all([
          legacy.entries.toArray(),
          legacy.contexts.toArray(),
          legacy.assets.toArray(),
        ]),
    );
    const garden = instance;
    if (!garden) throw new Error("GardenDB indisponível.");
    await garden.transaction(
      "rw",
      db.entries,
      db.contexts,
      db.assets,
      garden.meta,
      async () => {
        if (await garden.meta.get("life-migration-v1")) return;
        for (const entry of entries) {
          if (!(await db.entries.get(entry.id))) await db.entries.add(entry);
        }
        for (const context of contexts) {
          if (!(await db.contexts.get(context.id)))
            await db.contexts.add(context);
        }
        for (const asset of assets) {
          if (!(await db.assets.get(asset.id))) await db.assets.add(asset);
        }
        await garden.meta.add({ key: "life-migration-v1", value: 1 });
      },
    );
  } finally {
    legacy.close();
  }
}

export async function saveEntry(entry: LifeEntry, expected?: LifeEntry) {
  const parsed = entrySchema.parse(entry);
  const db = lifeDB();
  await db.transaction("rw", db.entries, db.intents, db.versions, async () => {
    const current = await db.entries.get(parsed.id);
    if (expected) {
      if (
        !current ||
        canonical(entrySchema.parse(current)) !==
          canonical(entrySchema.parse(expected))
      )
        throw new Error("Lembrança alterada em outra sessão.");
    }
    if (current && canonical(current) !== canonical(parsed))
      await db.versions.add(lifeVersion("life_entries", parsed.id, "edit", current));
    await db.entries.put(parsed);
    await db.intents.put({
      collection: "life_entries",
      id: parsed.id,
      token: crypto.randomUUID(),
      deleted: false,
    });
  });
}

export async function saveContext(
  context: LifeContext,
  expected?: LifeContext,
) {
  const parsed = contextSchema.parse(context);
  const db = lifeDB();
  await db.transaction("rw", db.contexts, db.intents, db.versions, async () => {
    const current = await db.contexts.get(parsed.id);
    if (parsed.kind === "relationship") {
      const person = await db.contexts.get(parsed.personId);
      if (person?.kind !== "person") throw new Error("Pessoa inválida.");
    }
    if (
      expected &&
      canonical(await db.contexts.get(parsed.id)) !== canonical(expected)
    )
      throw new Error("Contexto alterado em outra sessão.");
    if (current && canonical(current) !== canonical(parsed))
      await db.versions.add(lifeVersion("life_contexts", parsed.id, "edit", current));
    await db.contexts.put(parsed);
    await db.intents.put({
      collection: "life_contexts",
      id: parsed.id,
      token: crypto.randomUUID(),
      deleted: false,
    });
  });
}
