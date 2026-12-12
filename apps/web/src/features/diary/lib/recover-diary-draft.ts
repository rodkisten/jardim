import { reconcilePageSet } from "../../../utils/cloud-sync-orchestrator";
import { restoreCloudComposer } from "../../../utils/composer-cloud-restore";
import {
  ComposerConflictError,
  clearComposer,
  loadComposer,
} from "../../../utils/composer-store";
import { db } from "../../../utils/db";

type RecoveryOptions = {
  cloudAllowed: () => boolean;
  onRemoteFailure: () => void;
};

export async function recoverDiaryDraft({
  cloudAllowed,
  onRemoteFailure,
}: RecoveryOptions) {
  let value = await loadComposer();
  // Recover a publication committed before the previous tab could clear its draft.
  if (value.revision && (await db.publications.get(value.revision))) {
    try {
      await clearComposer(undefined, value.revision);
    } catch (cause) {
      if (!(cause instanceof ComposerConflictError)) throw cause;
      // Another tab saved a newer draft while the publication receipt was read.
    }
    value = await loadComposer();
  }
  if (
    cloudAllowed() &&
    !value.revision &&
    !value.draft.body &&
    !value.draft.title
  ) {
    try {
      if (await reconcilePageSet("composer_drafts", cloudAllowed)) {
        await restoreCloudComposer(cloudAllowed);
        value = await loadComposer();
      }
    } catch {
      onRemoteFailure();
    }
  }
  return value;
}
