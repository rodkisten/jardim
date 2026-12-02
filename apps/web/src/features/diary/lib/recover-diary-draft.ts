import { reconcilePageSet } from '../../../utils/cloud-sync-orchestrator';
import { restoreCloudComposer } from '../../../utils/composer-cloud-restore';
import { clearComposer, loadComposer } from '../../../utils/composer-store';
import { db } from '../../../utils/db';

type RecoveryOptions = {
  cloudAllowed: () => boolean;
  onRemoteFailure: () => void;
};

export async function recoverDiaryDraft({ cloudAllowed, onRemoteFailure }: RecoveryOptions) {
  let value = await loadComposer();
  // Recover a publication committed before the previous tab could clear its draft.
  if (value.revision && (await db.publications.get(value.revision))) {
    await clearComposer(undefined, value.revision);
    value = await loadComposer();
  }
  if (cloudAllowed() && !value.revision && !value.draft.body && !value.draft.title) {
    try {
      if (await reconcilePageSet('composer_drafts', cloudAllowed)) {
        await restoreCloudComposer(cloudAllowed);
        value = await loadComposer();
      }
    } catch {
      onRemoteFailure();
    }
  }
  return value;
}
