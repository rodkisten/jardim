import Dexie, { type EntityTable } from "dexie";
import { z } from "zod";
import { RichDocument } from "@rodkisten/jardim-contracts";
import { temporalSchema } from "./temporal";
import { type LifeAsset } from "./asset-domain";
import { type LifeContext, contextSchema } from "./context-domain";

export const entrySchema = z.object({
  id: z.string().uuid(),
  kind: z.enum(["seed", "event"]),
  original: z.string().trim().min(1).max(20000),
  title: z.string().trim().max(200),
  narrative: z.string().trim().max(20000),
  document: RichDocument.nullable().optional(),
  temporal: temporalSchema,
  contextIds: z.array(z.string().uuid()).default([]),
  createdAt: z.number(),
  updatedAt: z.number(),
});
export type LifeEntry = z.input<typeof entrySchema>;

class LifeDemoDB extends Dexie {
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

let instance: LifeDemoDB | undefined;
export function lifeDB() {
  instance ??= new LifeDemoDB();
  return instance;
}

export async function saveEntry(entry: LifeEntry) {
  await lifeDB().entries.put(entrySchema.parse(entry));
}

export async function saveContext(context: LifeContext) {
  const parsed = contextSchema.parse(context);
  const db = lifeDB();
  await db.transaction("rw", db.contexts, async () => {
    if (parsed.kind === "relationship") {
      const person = await db.contexts.get(parsed.personId);
      if (person?.kind !== "person") throw new Error("Pessoa inválida.");
    }
    await db.contexts.put(parsed);
  });
}
