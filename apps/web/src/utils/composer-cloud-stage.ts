import type { ComposerSnapshot } from './composer-store';
import { enqueueSync, syncDB } from './cloud-sync';
import { canonical } from './cloud-sync-capture';
import { planDraftStage } from './composer-cloud-plan';

// Call only after a complete remote pull and explicit synchronization authorization.
export async function stageComposerDraft(snapshot: ComposerSnapshot | null, allowed: () => boolean) {
  if (!allowed() || !navigator.locks) return 'unavailable' as const;
  return navigator.locks.request('jardim-cloud-sync', async () => {
    if (!allowed()) return 'unavailable' as const;
    const collection = 'composer_drafts' as const;
    const id = 'current';
    const remote = await syncDB.remote.get([collection, id]);
    const baseline = await syncDB.baseline.get([collection, id]);
    const pending = await syncDB.outbox.where('[collection+id]').equals([collection, id]).count();
    const payload = snapshot ? { draft: snapshot.draft, notes: snapshot.notes ?? [] } : null;
    const mutation = { collection, id, expectedRevision: Number(baseline?.revision ?? 0), deleted: snapshot === null, payload };
    const decision = planDraftStage({
      remoteRevision: Number(remote?.revision ?? 0),
      baselineRevision: mutation.expectedRevision,
      pending: pending > 0,
      hasAttachments: Boolean(snapshot?.attachments.length),
      envelopeBytes: new TextEncoder().encode(JSON.stringify(mutation)).length,
      deleted: mutation.deleted,
      unchanged: Boolean(baseline && baseline.deleted === mutation.deleted && canonical(baseline.payload) === canonical(payload)),
    });
    if (decision !== 'stage') return decision;
    if (!allowed()) return 'unavailable' as const;
    await enqueueSync(mutation);
    return decision;
  });
}
