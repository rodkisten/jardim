import { z } from "zod";
import { canonical } from "./cloud-sync-capture";
export function canAdopt(local: unknown, baseline: unknown, remote: unknown) {
  return (
    canonical(local) === canonical(remote) ||
    (baseline !== undefined && canonical(local) === canonical(baseline))
  );
}
import { syncDB } from "./cloud-sync";
import { astroDB } from "./astro-db";
import { promptDB } from "./oracle-prompts";
export const profileSchema = z
  .object({
    id: z.string().min(1).max(200),
    name: z.string().min(1).max(200),
    birthDate: z.iso.date(),
    birthTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$|^$/),
    city: z.string().max(300),
    latitude: z.number().min(-90).max(90).nullable(),
    longitude: z.number().min(-180).max(180).nullable(),
    utcOffset: z.string().regex(/^(?:[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00))?$/),
    timezone: z.string().max(100).optional(),
    self: z.boolean(),
  })
  .refine((p) => (p.latitude === null) === (p.longitude === null));
export const promptSchema = z.object({
  feature: z.enum(["astro", "faith"]),
  text: z.string().max(3000),
  tone: z
    .enum(["reflexivo", "poetico", "tecnico", "acolhedor", "direto"])
    .optional(),
  maxOutputTokens: z.number().int().min(256).max(8192).optional(),
});
export async function hydrateCloudRecords(allowed: () => boolean = () => true) {
  if (!navigator.locks) throw new Error("Lock unavailable");
  return navigator.locks.request("jardim-cloud-sync", async () => {
    const result = {
      imported: 0,
      skipped: 0,
      invalid: 0,
      updated: 0,
      divergent: 0,
    };
    for (const collection of ["astro_profiles", "oracle_prompts"] as const) {
      const records = await syncDB.remote
        .where("collection")
        .equals(collection)
        .toArray();
      for (const record of records) {
        if (!allowed()) return result;
        if (
          await syncDB.outbox
            .where("[collection+id]")
            .equals([collection, record.id])
            .count()
        ) {
          result.skipped++;
          continue;
        }
        const baseline = await syncDB.baseline.get([collection, record.id]);
        if (baseline && BigInt(record.revision) < BigInt(baseline.revision)) {
          result.skipped++;
          continue;
        }
        if (record.deleted) {
          // Remote tombstones only remove unchanged, previously acknowledged data.
          if (!baseline || baseline.deleted) {
            result.skipped++;
            continue;
          }
          const removed =
            collection === "astro_profiles"
              ? await astroDB.transaction("rw", astroDB.profiles, async () => {
                  const local = await astroDB.profiles.get(record.id);
                  if (local && canonical(local) !== canonical(baseline.payload))
                    return false;
                  await astroDB.profiles.delete(record.id);
                  return true;
                })
              : await promptDB.transaction("rw", promptDB.prompts, async () => {
                  if (record.id !== "astro" && record.id !== "faith")
                    return false;
                  const local = await promptDB.prompts.get(record.id);
                  if (local && canonical(local) !== canonical(baseline.payload))
                    return false;
                  await promptDB.prompts.delete(record.id);
                  return true;
                });
          if (removed) {
            await syncDB.baseline.put(record);
            result.updated++;
          } else result.divergent++;
          continue;
        }
        if (collection === "astro_profiles") {
          const parsed = profileSchema.safeParse(record.payload);
          if (!parsed.success || parsed.data.id !== record.id) {
            result.invalid++;
            continue;
          }
          const profile = parsed.data;
          const inserted = await astroDB.transaction(
            "rw",
            astroDB.profiles,
            async () => {
              const local = await astroDB.profiles.get(profile.id);
              if (local && canonical(local) === canonical(profile))
                return "same";
              if (
                local
                  ? !canAdopt(local, baseline?.payload, profile)
                  : !!baseline
              )
                return "divergent";
              if (
                profile.self &&
                (await astroDB.profiles.toArray()).some(
                  (p) => p.self && p.id !== profile.id,
                )
              )
                return "divergent";
              await astroDB.profiles.put(profile);
              return local ? "updated" : "imported";
            },
          );
          if (inserted === "divergent") result.divergent++;
          else {
            await syncDB.baseline.put(record);
            if (inserted === "same") result.skipped++;
            else result[inserted]++;
          }
        } else {
          const parsed = promptSchema.safeParse(record.payload);
          if (!parsed.success || parsed.data.feature !== record.id) {
            result.invalid++;
            continue;
          }
          const prompt = parsed.data;
          const inserted = await promptDB.transaction(
            "rw",
            promptDB.prompts,
            async () => {
              const local = await promptDB.prompts.get(prompt.feature);
              if (local && canonical(local) === canonical(prompt))
                return "same";
              if (
                local ? !canAdopt(local, baseline?.payload, prompt) : !!baseline
              )
                return "divergent";
              await promptDB.prompts.put(prompt);
              return local ? "updated" : "imported";
            },
          );
          if (inserted === "divergent") result.divergent++;
          else {
            await syncDB.baseline.put(record);
            if (inserted === "same") result.skipped++;
            else result[inserted]++;
          }
        }
      }
    }
    return result;
  });
}
