import { gardenSyncEnabled } from "./garden-sync-consent";
import { gardenCollection, reconcileGardenState } from "./garden-sync";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLiveQuery } from "dexie-react-hooks";
import { z } from "zod";
import {
  flushSync,
  pullSync,
  syncDB,
  enqueueSync,
  type Collection,
} from "./cloud-sync";
import { astroDB } from "./astro-db";
import { promptDB } from "./oracle-prompts";
const statusSchema = z.object({
  configured: z.boolean(),
  ready: z.boolean(),
  protocol: z.literal(1),
});
export async function syncStatus() {
  const response = await fetch("/v2/cloud-sync/status", {
    credentials: "same-origin",
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("Cloud sync unavailable");
  return statusSchema.parse(await response.json());
}
export async function reconcilePageSet(
  collection: Collection,
  allowed: () => boolean = () => true,
) {
  if (!navigator.locks) return false;
  return navigator.locks.request(
    "jardim-cloud-pull-" + collection,
    async () => {
      let cursor = (await syncDB.cursors.get(collection))?.afterId ?? "";
      for (let page = 0; page < 20; page++) {
        if (!allowed()) return false;
        const next = await pullSync(collection, cursor, true);
        if (next === null) return true;
        cursor = next;
      }
      return false;
    },
  );
}
// Stage new records only when the caller has authorized synchronization.
export async function stageLocalRecords(
  collection: "astro_profiles" | "oracle_prompts",
  allowed: () => boolean = () => true,
) {
  if (!navigator.locks) throw new Error("Lock unavailable");
  return navigator.locks.request("jardim-cloud-sync", async () => {
    const rows =
      collection === "astro_profiles"
        ? (await astroDB.profiles.toArray()).map((profile) => ({
            id: profile.id,
            payload: { ...profile },
          }))
        : (await promptDB.prompts.toArray()).map((prompt) => ({
            id: prompt.feature,
            payload: { ...prompt },
          }));
    let staged = 0;
    for (const row of rows) {
      if (!allowed()) break;
      const existing = await syncDB.remote.get([collection, row.id]);
      const pending = await syncDB.outbox
        .where("[collection+id]")
        .equals([collection, row.id])
        .count();
      if (existing || pending || !allowed()) continue;
      await enqueueSync({
        collection,
        id: row.id,
        expectedRevision: 0,
        deleted: false,
        payload: row.payload,
      });
      staged++;
    }
    return staged;
  });
}
export function useCloudSync(enabled: boolean) {
  const client = useQueryClient();
  const status = useQuery({
    queryKey: ["cloud-sync", "status"],
    queryFn: syncStatus,
    enabled,
    refetchInterval: 60000,
    retry: false,
  });
  const pending = useLiveQuery(
    () => syncDB.outbox.where("state").equals("pending").count(),
    [],
  );
  const conflicts = useLiveQuery(
    () => syncDB.outbox.where("state").equals("conflict").count(),
    [],
  );
  const sync = useMutation({
    mutationFn: async () => {
      if (!enabled || !(await syncStatus()).ready)
        throw new Error("Cloud sync unavailable");
      const gardenAllowed = () => enabled && gardenSyncEnabled();
      const gardenComplete =
        !gardenAllowed() ||
        (await reconcilePageSet(gardenCollection, gardenAllowed));
      if (gardenComplete && gardenAllowed())
        await reconcileGardenState(gardenAllowed);
      const result = await flushSync();
      const complete = await Promise.all([
        reconcilePageSet("astro_profiles"),
        reconcilePageSet("oracle_prompts"),
      ]);
      const gardenAfter =
        !gardenAllowed() ||
        (await reconcilePageSet(gardenCollection, gardenAllowed));
      if (gardenAfter && gardenAllowed())
        await reconcileGardenState(gardenAllowed);
      return {
        ...result,
        complete: complete.every(Boolean) && gardenComplete && gardenAfter,
      };
    },
    onSettled: () => {
      void client.invalidateQueries({ queryKey: ["cloud-sync", "status"] });
    },
  });
  const paused = useLiveQuery(
    () => syncDB.outbox.where("state").equals("paused").count(),
    [],
  );
  const cached = useLiveQuery(() => syncDB.remote.count(), []);
  return { status, pending, conflicts, paused, cached, sync };
}
