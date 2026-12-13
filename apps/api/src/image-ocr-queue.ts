import { z } from "@rodkisten/jardim-contracts";
import { profile } from "./image-ocr";

const supported = new Set(["image/png", "image/jpeg", "image/webp"]);

/** Resolve content identity from trusted immutable storage metadata. */
export async function enqueueImageOcr(env: Env, id: string, retry = false) {
  if (!z.uuid().safeParse(id).success)
    return new Response("Invalid ID", { status: 400 });
  const object = await env.MEDIA.head(id);
  if (!object) return new Response("Not found", { status: 404 });
  return enqueueStoredImageOcr(env, id, object, retry);
}

/** Reuse trusted R2 list metadata during incremental recovery. */
export async function enqueueStoredImageOcr(
  env: Env,
  id: string,
  object: R2Object,
  retry = false,
) {
  if (!z.uuid().safeParse(id).success)
    return new Response("Invalid ID", { status: 400 });
  if (
    object.size <= 0 ||
    object.size > 12 * 1024 * 1024 ||
    !supported.has(object.httpMetadata?.contentType ?? "")
  )
    return new Response("Unsupported image", { status: 415 });
  const digest = object.customMetadata?.sha256;
  if (!digest || !/^[a-f0-9]{64}$/.test(digest))
    return new Response("Missing content identity", { status: 409 });
  const now = Date.now();
  const statements = [
    env.DB.prepare(
      "INSERT INTO image_ocr_jobs(sha256,profile,updated_at) VALUES(?,?,?) ON CONFLICT DO NOTHING",
    ).bind(digest, profile, now),
    env.DB.prepare(
      "INSERT INTO image_ocr_refs(media_id,sha256,profile) VALUES(?,?,?) ON CONFLICT DO NOTHING",
    ).bind(id, digest, profile),
  ];
  if (retry)
    statements.push(
      env.DB.prepare(
        "UPDATE image_ocr_jobs SET state='pending',attempts=0,retry_at=0,lease_token=NULL,lease_until=NULL,error=NULL,updated_at=? WHERE sha256=? AND profile=? AND state='failed'",
      ).bind(now, digest, profile),
    );
  await env.DB.batch(statements);
  return Response.json({ mediaId: id, accepted: true }, { status: 202 });
}

export async function imageOcrStatus(env: Env) {
  const rows = await env.DB.prepare(
    "SELECT state, COUNT(*) AS count FROM image_ocr_jobs WHERE profile=? GROUP BY state",
  )
    .bind(profile)
    .all();
  return Response.json({ jobs: rows.results });
}

/** Claim a due job atomically, including expired leases. */
export async function claimImageOcr(env: Env, now = Date.now()) {
  const token = crypto.randomUUID();
  await env.DB.prepare(
    "UPDATE image_ocr_jobs SET state='failed',error='ocr_retry_exhausted',lease_token=NULL,lease_until=NULL,updated_at=? WHERE profile=? AND attempts>=5 AND ((state='pending' AND retry_at<=?) OR (state='running' AND lease_until<=?))",
  )
    .bind(now, profile, now, now)
    .run();
  return env.DB.prepare(
    "UPDATE image_ocr_jobs SET state='running',attempts=attempts+1,lease_token=?,lease_until=?,updated_at=? WHERE (sha256,profile)=(SELECT sha256,profile FROM image_ocr_jobs WHERE profile=? AND attempts<5 AND ((state='pending' AND retry_at<=?) OR (state='running' AND lease_until<=?)) ORDER BY CASE WHEN retry_at=0 THEN updated_at ELSE retry_at END,sha256 LIMIT 1) RETURNING sha256,profile,attempts,lease_token",
  )
    .bind(token, now + 300000, now, profile, now, now)
    .first<{
      sha256: string;
      profile: string;
      attempts: number;
      lease_token: string;
    }>();
}
