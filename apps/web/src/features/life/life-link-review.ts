import { canonical } from "../../utils/cloud-sync-equality";
import { contextSchema } from "./context-domain";
import { entrySchema, lifeDB, saveEntry } from "./store";
import { reviewedContextIds, type ContextLinkReviewSnapshot } from "./life-investigation";

export async function saveReviewedContextLink(review: ContextLinkReviewSnapshot) {
  const ids = reviewedContextIds(review);
  const db = lifeDB();
  // The existing saveEntry transaction is a compatible nested transaction.
  // Keep freshness of the source/context and target CAS in one atomic scope.
  await db.transaction("rw", db.entries, db.contexts, db.intents, db.versions, async () => {
    const [source, context] = await Promise.all([
      db.entries.get(review.source.id),
      db.contexts.get(review.context.id),
    ]);
    if (!source || !context ||
      canonical(entrySchema.parse(source)) !== canonical(entrySchema.parse(review.source)) ||
      canonical(contextSchema.parse(context)) !== canonical(contextSchema.parse(review.context))) {
      throw new Error("Os registros revisados foram alterados.");
    }
    await saveEntry({ ...review.target, contextIds: ids, updatedAt: Date.now() }, review.target);
  });
}
