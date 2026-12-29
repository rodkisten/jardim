import Dexie, { type EntityTable } from "dexie";
import { z } from "zod";
import { temporalSchema } from "./temporal";

export const entrySchema = z.object({
  id: z.string().uuid(),
  kind: z.enum(["seed", "event"]),
  original: z.string().trim().min(1).max(20000),
  title: z.string().trim().max(200),
  narrative: z.string().trim().max(20000),
  temporal: temporalSchema,
  createdAt: z.number(),
  updatedAt: z.number(),
});
export type LifeEntry = z.infer<typeof entrySchema>;

class LifeDemoDB extends Dexie {
  entries!: EntityTable<LifeEntry, "id">;

  constructor() {
    super("jardim-life-synthetic-alpha");
    this.version(1).stores({ entries: "id,kind,createdAt" });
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
