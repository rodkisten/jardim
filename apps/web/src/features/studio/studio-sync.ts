import { studioDb } from "./studio-store";
import { uploadDraftAttachments } from "../../utils/composer-cloud-media";
let pending: Promise<void> | undefined;
export function syncStudioAudio(): Promise<void> {
  if (pending) return pending;
  pending = (async () => {
    if (!navigator.onLine) return;
    const rows = await studioDb.recordings.toArray();
    for (const row of rows) {
      if (row.mediaId || !await studioDb.recordings.get(row.id)) continue;
      const [manifest] = await uploadDraftAttachments([row], () => navigator.onLine);
      await studioDb.recordings.update(row.id, { mediaId: manifest.mediaId });
    }
  })().finally(() => { pending = undefined; });
  return pending;
}
