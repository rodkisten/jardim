import type { ComposerSnapshot } from "./composer-store";
import { enqueueSync, syncDB } from "./cloud-sync";
import { canonical } from "./cloud-sync-capture";
import { planDraftStage } from "./composer-cloud-plan";
import { uploadDraftAttachments } from "./composer-cloud-media";

// Call only after a complete remote pull and explicit synchronization authorization.
export async function stageComposerDraft(
  snapshot: ComposerSnapshot | null,
  allowed: () => boolean,
  stillCurrent: () => Promise<boolean> = async () => true,
) {
  if (!allowed() || !navigator.locks) return "unavailable" as const;
  return navigator.locks.request("jardim-cloud-sync", async () => {
    if (!allowed()) return "unavailable" as const;
    const collection = "composer_drafts" as const;
    const id = "current";
    const remote = await syncDB.remote.get([collection, id]);
    const baseline = await syncDB.baseline.get([collection, id]);
    const pending = await syncDB.outbox
      .where("[collection+id]")
      .equals([collection, id])
      .count();
    if (pending) return "wait" as const;
    if (remote?.revision !== baseline?.revision) return "conflict" as const;
    if (snapshot?.attachments.some((item) => item.optimizing || !item.id))
      return "attachments-required" as const;
    const attachments = snapshot?.attachments.length
      ? await uploadDraftAttachments(snapshot.attachments, allowed)
      : [];
    if (!allowed()) return "unavailable" as const;
    const latest = await syncDB.remote.get([collection, id]);
    if (latest?.revision !== remote?.revision) return "conflict" as const;
    const payload = snapshot
      ? { draft: snapshot.draft, notes: snapshot.notes ?? [], attachments }
      : null;
    const mutation = {
      collection,
      id,
      expectedRevision: Number(baseline?.revision ?? 0),
      deleted: snapshot === null,
      payload,
    };
    const decision = planDraftStage({
      remoteRevision: Number(remote?.revision ?? 0),
      baselineRevision: mutation.expectedRevision,
      pending: pending > 0,
      hasAttachments: false,
      envelopeBytes: new TextEncoder().encode(JSON.stringify(mutation)).length,
      deleted: mutation.deleted,
      unchanged: Boolean(
        baseline &&
        baseline.deleted === mutation.deleted &&
        canonical(baseline.payload) === canonical(payload),
      ),
    });
    if (decision !== "stage") return decision;
    if (!allowed() || !(await stillCurrent()) || !allowed())
      return "unavailable" as const;
    await enqueueSync(mutation);
    return decision;
  });
}
