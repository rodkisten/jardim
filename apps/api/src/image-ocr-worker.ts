import { z } from "@rodkisten/jardim-contracts";
import type { FailureReporter } from "./observability";
import { claimImageOcr } from "./image-ocr-queue";

const Result = z
  .object({
    schemaVersion: z.literal(1),
    engine: z.string().min(1).max(80),
    text: z.string().max(32000),
  })
  .passthrough();

type Recognize = (
  image: R2ObjectBody,
  correlationId: string,
) => Promise<unknown>;
type Claim = NonNullable<Awaited<ReturnType<typeof claimImageOcr>>>;

async function persist(env: Env, job: Claim, input: unknown) {
  const parsed = Result.safeParse(input);
  if (!parsed.success) throw Error("ocr_invalid_result");
  const result = parsed.data;
  const payload = JSON.stringify(result);
  if (new TextEncoder().encode(payload).length > 512000)
    throw Error("ocr_result_too_large");
  const id = crypto.randomUUID();
  const now = Date.now();
  const normalized = result.text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
  const writes = await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO image_ocr_results(id,sha256,profile,engine,raw_text,normalized_text,payload,created_at) SELECT ?,?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM image_ocr_jobs WHERE sha256=? AND profile=? AND lease_token=? AND state='running' AND lease_until>?)",
    ).bind(
      id,
      job.sha256,
      job.profile,
      result.engine,
      result.text,
      normalized,
      payload,
      now,
      job.sha256,
      job.profile,
      job.lease_token,
      now,
    ),
    env.DB.prepare(
      "UPDATE image_ocr_jobs SET state='complete',result_id=?,lease_token=NULL,lease_until=NULL,error=NULL,updated_at=? WHERE sha256=? AND profile=? AND lease_token=? AND state='running' AND lease_until>?",
    ).bind(id, now, job.sha256, job.profile, job.lease_token, now),
  ]);
  // D1 may count FTS trigger writes in the batch metadata. Confirm ownership
  // via the committed result ID rather than treating an inflated count as failure.
  if (writes[0]?.meta.changes !== 1 || writes[1]?.meta.changes !== 1) {
    const committed = await env.DB.prepare(
      "SELECT result_id FROM image_ocr_jobs WHERE sha256=? AND profile=? AND state='complete' AND result_id=?",
    )
      .bind(job.sha256, job.profile, id)
      .first<{ result_id: string }>();
    if (committed?.result_id !== id) throw Error("ocr_lease_lost");
  }
  console.info("ocr.stage", {
    worker: "jardim",
    correlationId: job.lease_token,
    stage: "d1_fts_persisted",
    durationMs: Date.now() - now,
  });
}

async function fail(
  env: Env,
  job: Claim,
  cause: unknown,
  reportFailure?: FailureReporter,
) {
  const message = cause instanceof Error ? cause.message : "";
  const code = /^(ocr_[a-z_]+|ocr_remote_http_[1-5][0-9]{2})$/.test(message)
    ? message
    : "recognition_failed";
  console.warn("[image-ocr]", {
    code,
    correlationId: job.lease_token,
    attempts: job.attempts,
    permanent: code === "ocr_invalid_source" || code === "ocr_remote_http_415",
    errorType: cause instanceof Error ? cause.name : "Unknown",
  });
  reportFailure?.("ocr", new Error(code), job.lease_token);
  const now = Date.now();
  await env.DB.prepare(
    "UPDATE image_ocr_jobs SET state=?,retry_at=?,lease_token=NULL,lease_until=NULL,error=?,updated_at=? WHERE sha256=? AND profile=? AND lease_token=? AND state='running'",
  )
    .bind(
      job.attempts >= 5 ||
        code === "ocr_invalid_source" ||
        code === "ocr_remote_http_415"
        ? "failed"
        : "pending",
      now + Math.min(3600000, 60000 * 2 ** job.attempts),
      code,
      now,
      job.sha256,
      job.profile,
      job.lease_token,
    )
    .run();
}

/** Process one job using an injected recognition transport. */
export async function processImageOcr(
  env: Env,
  recognize: Recognize,
  reportFailure?: FailureReporter,
) {
  const job = await claimImageOcr(env);
  if (!job) return false;
  try {
    console.info("ocr.stage", {
      worker: "jardim",
      correlationId: job.lease_token,
      stage: "claim",
      attempts: job.attempts,
    });
    const refs = await env.DB.prepare(
      "SELECT media_id FROM image_ocr_refs WHERE sha256=? AND profile=? ORDER BY media_id LIMIT 20",
    )
      .bind(job.sha256, job.profile)
      .all<{ media_id: string }>();
    for (const ref of refs.results) {
      const readStarted = Date.now();
      const image = await env.MEDIA.get(ref.media_id).catch(() => {
        throw Error("ocr_r2_read_failed");
      });
      if (!image) continue;
      console.info("ocr.stage", {
        worker: "jardim",
        correlationId: job.lease_token,
        stage: "r2_read",
        durationMs: Date.now() - readStarted,
      });
      if (image.customMetadata?.sha256 !== job.sha256) {
        await image.body.cancel();
        continue;
      }
      try {
        const recognized = await recognize(image, job.lease_token);
        await persist(env, job, recognized).catch((cause) => {
          if (cause instanceof Error && cause.message.startsWith("ocr_"))
            throw cause;
          throw Error("ocr_persistence_failed");
        });
      } finally {
        if (!image.body.locked)
          await image.body.cancel().catch(() => undefined);
      }
      return true;
    }
    throw Error("ocr_source_unavailable");
  } catch (cause) {
    await fail(env, job, cause, reportFailure);
  }
  return true;
}
