import { flushSync } from "./cloud-sync";
import { reconcilePageSet, syncStatus } from "./cloud-sync-orchestrator";
import { loadComposer, type ComposerSnapshot } from "./composer-store";
import { stageComposerDraft } from "./composer-cloud-stage";

export const COMPOSER_CLOUD_DELAY = 2000;
export async function syncComposerGeneration(
  snapshot: ComposerSnapshot,
  allowed: () => boolean,
) {
  const current = async () => {
    if (!allowed()) return false;
    const persisted = await loadComposer();
    return allowed() && persisted.revision === snapshot.revision;
  };
  if (!snapshot.revision || !(await current())) return "stale" as const;
  if (!(await syncStatus()).ready || !(await current()))
    return "unavailable" as const;
  if (
    !(await reconcilePageSet("composer_drafts", allowed)) ||
    !(await current())
  )
    return "unavailable" as const;
  // Publication must explicitly stage deletion; never infer it from empty text.
  if (
    !snapshot.draft.title &&
    !snapshot.draft.body &&
    !snapshot.draft.tags &&
    !snapshot.draft.document &&
    !snapshot.notes?.length &&
    !snapshot.attachments.length
  )
    return "empty" as const;
  const decision = await stageComposerDraft(snapshot, allowed, current);
  if ((decision === "stage" || decision === "wait") && (await current()))
    await flushSync(allowed);
  return decision;
}
export function createComposerCloudScheduler(
  run: (
    snapshot: ComposerSnapshot,
    isCurrent: () => boolean,
  ) => Promise<unknown>,
  onError: (error: unknown) => void,
) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let generation = 0;
  return {
    schedule(snapshot: ComposerSnapshot) {
      clearTimeout(timer);
      const token = ++generation;
      timer = setTimeout(() => {
        const isCurrent = () => token === generation;
        if (isCurrent())
          void run(snapshot, isCurrent).catch((error) => {
            if (isCurrent()) onError(error);
          });
      }, COMPOSER_CLOUD_DELAY);
    },
    cancel() {
      generation++;
      clearTimeout(timer);
    },
  };
}
