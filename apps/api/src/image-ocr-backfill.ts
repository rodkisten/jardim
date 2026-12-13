import { enqueueStoredImageOcr } from "./image-ocr-queue";

const pageSize = 50;
const interval = 24 * 60 * 60 * 1000;

/** Scan immutable attachment keys, in bounded pages; never reset existing jobs. */
export async function backfillImageOcr(env: Env, now = Date.now()) {
  const state = await env.DB.prepare(
    "SELECT cursor,next_scan_at,updated_at FROM image_ocr_backfill WHERE id=1",
  ).first<{
    cursor: string | null;
    next_scan_at: number;
    updated_at: number;
  }>();
  if (!state || state.next_scan_at > now) return;
  const page = await env.MEDIA.list({
    limit: pageSize,
    ...(state.cursor ? { cursor: state.cursor } : {}),
    include: ["httpMetadata", "customMetadata"],
  });
  let accepted = 0;
  for (const object of page.objects) {
    // Originals and unrelated media namespaces are not publication attachment IDs.
    const response = await enqueueStoredImageOcr(env, object.key, object);
    if (response.ok) accepted++;
  }
  const cursor = page.truncated ? page.cursor : null;
  const nextScan = page.truncated ? now : now + interval;
  await env.DB.prepare(
    "UPDATE image_ocr_backfill SET cursor=?,next_scan_at=?,updated_at=? WHERE id=1 AND updated_at=?",
  )
    .bind(cursor, nextScan, now, state.updated_at)
    .run();
  console.info("ocr.backfill", {
    worker: "jardim",
    listed: page.objects.length,
    accepted,
    complete: !page.truncated,
  });
}
