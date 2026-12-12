import { z } from "zod";
import { RichDocument } from "@rodkisten/jardim-contracts";
import { restoreDraftAttachments } from "./composer-cloud-media";
import {
  loadComposer,
  saveComposer,
  type ComposerSnapshot,
} from "./composer-store";
import { syncDB } from "./cloud-sync";

const note = z.object({
  id: z.string(),
  title: z.string(),
  body: z.string(),
  document: RichDocument.nullable(),
});
const attachment = z.object({
  id: z.uuid(),
  name: z.string(),
  lastModified: z.number(),
  mediaId: z.uuid(),
  originalId: z.uuid().optional(),
  originalName: z.string().optional(),
});
export const cloudDraftPayload = z
  .object({
    draft: z.object({
      title: z.string(),
      body: z.string(),
      tags: z.string(),
      document: RichDocument.nullable(),
    }),
    notes: z.array(note),
    attachments: z.array(attachment).max(5),
  })
  .refine(
    (value) =>
      new Set(value.attachments.map((item) => item.id)).size ===
      value.attachments.length,
  );

export function isPristineComposer(snapshot: ComposerSnapshot) {
  return (
    !snapshot.revision &&
    !snapshot.draft.title &&
    !snapshot.draft.body &&
    !snapshot.draft.tags &&
    !snapshot.draft.document &&
    !snapshot.notes?.length &&
    !snapshot.attachments.length
  );
}

// Explicit recovery only. Never replace an existing local generation or acknowledge
// a remote revision until all attachments and the local CAS write succeed.
export async function restoreCloudComposer(allowed: () => boolean) {
  if (!allowed() || !navigator.locks) return "unavailable" as const;
  return navigator.locks.request("jardim-cloud-sync", async () => {
    const key: ["composer_drafts", string] = ["composer_drafts", "current"];
    if (!allowed()) return "unavailable" as const;
    const local = await loadComposer();
    if (!isPristineComposer(local)) return "local-conflict" as const;
    if (await syncDB.outbox.where("[collection+id]").equals(key).count())
      return "pending" as const;
    const remote = await syncDB.remote.get(key);
    if (!remote || remote.deleted) return "empty" as const;
    const payload = cloudDraftPayload.parse(remote.payload);
    const attachments = await restoreDraftAttachments(payload.attachments);
    if (!allowed()) return "unavailable" as const;
    const latest = await syncDB.remote.get(key);
    if (latest?.revision !== remote.revision) return "remote-conflict" as const;
    if (!isPristineComposer(await loadComposer()))
      return "local-conflict" as const;
    await saveComposer(
      {
        id: "current",
        draft: payload.draft,
        notes: payload.notes,
        attachments,
      },
      undefined,
      local.revision,
    );
    await syncDB.baseline.put(remote);
    return "restored" as const;
  });
}
