import { syncDB } from "../../utils/cloud-sync";
import { lifeDB, type LifeVersion } from "./store";

const identity = (row: { collection: string; id: string }) => JSON.stringify([row.collection, row.id]);
const versionIdentity = (row: LifeVersion) => identity({ collection: row.collection, id: row.recordId });
export const isLife = (row: { collection: string }) => row.collection.startsWith("life_");

async function protection() {
  const db = lifeDB();
  const [intents, resolutions, queue] = await Promise.all([
    db.intents.toArray(), db.resolutions.toArray(), syncDB.outbox.toArray(),
  ]);
  return new Set([...intents, ...resolutions, ...queue.filter(isLife)].map(identity));
}
function versionBytes(version: LifeVersion) {
  const snapshot = version.snapshot;
  if (!snapshot || !("blob" in snapshot)) return 0;
  return (snapshot.blob instanceof Blob ? snapshot.blob.size : 0) +
    ("original" in snapshot && snapshot.original instanceof Blob ? snapshot.original.size : 0);
}
export async function previewLifeRetention(days: number) {
  if (!Number.isInteger(days) || days < 1 || days > 3650)
    throw new Error("Prazo inválido.");
  const cutoff = Date.now() - days * 86400000;
  const [protectedIds, versions, archive] = await Promise.all([
    protection(), lifeDB().versions.where("createdAt").below(cutoff).toArray(),
    syncDB.archive.where("archivedAt").below(cutoff).toArray(),
  ]);
  const eligible = versions.filter((row) => !protectedIds.has(versionIdentity(row)));
  const archived = archive.filter((row) => isLife(row) && !protectedIds.has(identity(row)));
  return { cutoff, versionIds: eligible.map((row) => row.id), archiveKeys: archived.map((row) => row.key),
    protectedCount: versions.length - eligible.length + archive.filter(isLife).length - archived.length,
    mediaBytes: eligible.reduce((sum, row) => sum + versionBytes(row), 0) };
}
export type LifeRetentionPreview = Awaited<ReturnType<typeof previewLifeRetention>>;

/** Delete only previewed historical rows, rechecking protection under existing locks. */
export async function applyLifeRetention(preview: LifeRetentionPreview, includeArchive: boolean) {
  if (!navigator.locks) throw new Error("Bloqueios indisponíveis.");
  return navigator.locks.request("jardim-life-sync", () =>
    navigator.locks.request("jardim-cloud-sync", async () => {
      const db = lifeDB();
      const blocked = await protection();
      const versions = await db.transaction("rw", db.versions, db.intents, db.resolutions, async () => {
        let removed = 0;
        for (const id of preview.versionIds) {
          const row = await db.versions.get(id);
          if (!row || row.createdAt >= preview.cutoff || blocked.has(versionIdentity(row))) continue;
          const key: [LifeVersion["collection"], string] = [row.collection, row.recordId];
          if (await db.intents.get(key) || await db.resolutions.get(key)) continue;
          await db.versions.delete(id);
          removed++;
        }
        return removed;
      });
      let archived = 0;
      let archiveIncomplete = false;
      if (includeArchive) {
        try {
          const latest = await protection();
          archived = await syncDB.transaction("rw", syncDB.archive, syncDB.outbox, async () => {
            let removed = 0;
            for (const key of preview.archiveKeys) {
              const row = await syncDB.archive.get(key);
              if (!row || !isLife(row) || row.archivedAt >= preview.cutoff || latest.has(identity(row))) continue;
              if (await syncDB.outbox.where("[collection+id]").equals([row.collection, row.id]).count()) continue;
              await syncDB.archive.delete(key);
              removed++;
            }
            return removed;
          });
        } catch { archiveIncomplete = true; }
      }
      return { versions, archived, archiveIncomplete };
    }),
  );
}
