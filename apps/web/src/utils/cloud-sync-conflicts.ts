import {
  gardenCollection,
  gardenPayload,
  gardenFits,
  gardenMutation,
} from "./garden-sync";
import { syncDB } from "./cloud-sync";
async function readResolvableConflict(key: string, revision: string) {
  const item = await syncDB.outbox.get(key);
  if (!item || (item.state !== "conflict" && item.state !== "paused"))
    throw new Error("Conflict changed");
  // LIFE conflict resolution must coordinate with its private local journal.
  if (item.collection.startsWith("life_"))
    throw new Error("LIFE conflict requires private reconciliation");
  const remote = await syncDB.remote.get([item.collection, item.id]);
  if (!remote || remote.revision !== revision)
    throw new Error("Remote changed");
  const next = Number(revision);
  if (!Number.isSafeInteger(next) || next < 1)
    throw new Error("Invalid revision");
  return { item, remote, next };
}

export async function resolveCloudConflict(
  key: string,
  revision: string,
  choice: "local" | "remote",
) {
  if (!navigator.locks) throw new Error("Lock unavailable");
  return navigator.locks.request("jardim-cloud-sync", () =>
    syncDB.transaction(
      "rw",
      syncDB.outbox,
      syncDB.remote,
      syncDB.archive,
      syncDB.garden,
      syncDB.baseline,
      async () => {
        const { item, remote, next } = await readResolvableConflict(
          key,
          revision,
        );
        if (item.collection === gardenCollection) {
          const local = await syncDB.garden.get(item.id);
          const parsed = gardenPayload.safeParse(remote.payload);
          if (!local?.values || (!remote.deleted && !parsed.success))
            throw new Error("Invalid card state");
          const mutation = gardenMutation(item.id, local.values, next);
          await syncDB.archive.add({
            ...item,
            key: crypto.randomUUID(),
            archivedAt: Date.now(),
          });
          if (choice === "local") {
            if (!gardenFits(mutation)) throw new Error("Mutation too large");
            await syncDB.outbox.add({
              ...mutation,
              key: crypto.randomUUID(),
              state: "pending",
              attempts: 0,
              nextAt: Date.now(),
            });
          } else {
            // Archive the current local intent too, including edits since the conflict.
            await syncDB.archive.add({
              ...item,
              ...mutation,
              key: crypto.randomUUID(),
              archivedAt: Date.now(),
            });
            await syncDB.garden.put({
              key: item.id,
              values: remote.deleted ? null : parsed.data!.values,
            });
            await syncDB.baseline.put(remote);
          }
          await syncDB.outbox.delete(key);
          return;
        }
        await syncDB.archive.add({
          ...item,
          key: crypto.randomUUID(),
          archivedAt: Date.now(),
        });
        if (choice === "local") {
          // A changed expected revision is a new mutation, never reuse its receipt ID.
          await syncDB.outbox.add({
            ...item,
            key: crypto.randomUUID(),
            expectedRevision: next,
            state: "pending",
            attempts: 0,
            nextAt: Date.now(),
          });
          await syncDB.outbox.delete(key);
        } else {
          await syncDB.outbox.update(key, { state: "paused" });
        }
      },
    ),
  );
}
