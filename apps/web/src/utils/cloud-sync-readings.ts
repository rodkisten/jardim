import { z } from "zod";
import { celestialDB } from "./celestial-db";
import { syncDB, enqueueSync } from "./cloud-sync";
import { canonical } from "./cloud-sync-equality";
export const readingSchema = z.object({
  id: z.string().uuid(),
  chart: z.string().max(1000),
  kind: z.string().max(100),
  label: z.string().max(200),
  text: z.string().max(65536),
  model: z.string().max(200),
  createdAt: z.number().int().nonnegative(),
});
export function readingDecision(
  local: unknown,
  remote: unknown,
  baseline: unknown,
) {
  if (local === undefined)
    return baseline === undefined ? "insert" : "preserve";
  if (canonical(local) === canonical(remote)) return "same";
  return "preserve";
}
export async function syncReadings(allowed: () => boolean) {
  return navigator.locks.request("jardim-cloud-sync", async () => {
    const collection = "oracle_history" as const;
    let staged = 0,
      imported = 0,
      divergent = 0,
      invalid = 0;
    for (const record of await syncDB.remote
      .where("collection")
      .equals(collection)
      .toArray()) {
      if (!allowed()) return { staged, imported, divergent, invalid };
      if (
        record.deleted ||
        (await syncDB.outbox
          .where("[collection+id]")
          .equals([collection, record.id])
          .count())
      )
        continue;
      const parsed = readingSchema.safeParse(record.payload);
      if (!parsed.success || parsed.data.id !== record.id) {
        invalid++;
        continue;
      }
      const baseline = await syncDB.baseline.get([collection, record.id]);
      if (baseline && BigInt(baseline.revision) > BigInt(record.revision))
        continue;
      const decision = await celestialDB.transaction(
        "rw",
        celestialDB.readings,
        async () => {
          const action = readingDecision(
            await celestialDB.readings.get(record.id),
            parsed.data,
            baseline,
          );
          if (action === "insert" && allowed())
            await celestialDB.readings.add(parsed.data);
          return action;
        },
      );
      if (decision === "preserve") {
        divergent++;
        continue;
      }
      if (!allowed()) return { staged, imported, divergent, invalid };
      await syncDB.baseline.put(record);
      if (decision === "insert") imported++;
    }
    for (const row of await celestialDB.readings.toArray()) {
      if (!allowed()) break;
      if (
        (await syncDB.remote.get([collection, row.id])) ||
        (await syncDB.baseline.get([collection, row.id])) ||
        (await syncDB.outbox
          .where("[collection+id]")
          .equals([collection, row.id])
          .count())
      )
        continue;
      if (
        !readingSchema.safeParse(row).success ||
        new TextEncoder().encode(JSON.stringify(row)).length > 64000
      ) {
        invalid++;
        continue;
      }
      if (!allowed()) break;
      await enqueueSync({
        collection,
        id: row.id,
        expectedRevision: 0,
        deleted: false,
        payload: { ...row },
      });
      staged++;
    }
    return { staged, imported, divergent, invalid };
  });
}
