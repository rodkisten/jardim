import { investigationSchema, entrySchema, type LifeInvestigationRecord } from "@rodkisten/jardim-contracts/life";
import { canonical } from "../../utils/cloud-sync-equality";
import { lifeDB, saveEntry } from "./store";
import { defaultInvestigationFilters, maxComparisonSources } from "./life-investigation-workbench";

export function initialInvestigation(record?: LifeInvestigationRecord, candidateId = ""): LifeInvestigationRecord {
  const draft: LifeInvestigationRecord = record ?? {
    sourceIds: [], candidateId: "", view: "notebook", query: "",
    filters: defaultInvestigationFilters, question: "", notes: "", hypothesis: "",
    review: "open", reviewedAt: null, updatedAt: 0,
  };
  if (!candidateId || draft.sourceIds.includes(candidateId)) return draft;
  if (draft.sourceIds.length >= maxComparisonSources) return draft;
  return { ...draft, sourceIds: [...draft.sourceIds, candidateId], candidateId,
    view: "compare", review: "open", reviewedAt: null };
}

export async function saveInvestigationRecord(
  anchorId: string,
  expected: LifeInvestigationRecord | undefined,
  draft: LifeInvestigationRecord,
) {
  const record = investigationSchema.parse({ ...draft, updatedAt: Date.now() });
  if (record.sourceIds.includes(anchorId)) throw new Error("Fonte inválida.");
  const db = lifeDB();
  // Use the same local revision, history and intent transaction as every other LIFE edit.
  await db.transaction("rw", db.entries, db.intents, db.versions, async () => {
    const current = await db.entries.get(anchorId);
    if (!current || canonical(current.investigation ?? null) !== canonical(expected ?? null))
      throw new Error("Investigação alterada. Reabra a versão atual.");
    const next = entrySchema.parse({ ...current, investigation: record, updatedAt: record.updatedAt });
    // Existing sync transport has a bounded mutation size; fail before claiming persistence.
    if (new TextEncoder().encode(JSON.stringify({ collection: "life_entries", id: next.id, payload: next, expectedRevision: Number.MAX_SAFE_INTEGER, deleted: false })).length > 65536)
      throw new Error("Registro excede o limite de sincronização.");
    await saveEntry(next, current);
  });
  return record;
}
