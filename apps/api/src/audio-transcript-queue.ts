import { z } from "@rodkisten/jardim-contracts";

const formats = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/ogg",
  "audio/mpeg",
  "audio/wav",
  "audio/aac",
]);

export const transcriptMaxAttempts = 5;
const leaseMs = 300000;

export type TranscriptJob = {
  media_id: string;
  sha256: string;
  attempts: number;
  lease_token: string;
};

/** Trust content identity only from the existing immutable R2 attachment. */
export async function enqueueStoredAudio(
  env: Env,
  id: string,
  object: R2Object,
  retry = false,
  now = Date.now(),
) {
  if (!z.uuid().safeParse(id).success)
    return new Response("Invalid ID", { status: 400 });
  if (
    object.size <= 0 ||
    object.size > 12 * 1024 * 1024 ||
    !formats.has(object.httpMetadata?.contentType ?? "")
  )
    return new Response("Unsupported audio", { status: 415 });
  const digest = object.customMetadata?.sha256;
  if (!digest || !/^[a-f0-9]{64}$/.test(digest))
    return new Response("Missing content identity", { status: 409 });
  const statements = [
    env.DB.prepare(
      "INSERT INTO audio_transcript_jobs(media_id,sha256,state,updated_at) VALUES(?,?,CASE WHEN EXISTS(SELECT 1 FROM audio_transcripts WHERE media_id=? AND sha256=?) THEN 'complete' ELSE 'pending' END,?) ON CONFLICT(media_id) DO NOTHING",
    ).bind(id, digest, id, digest, now),
  ];
  if (retry)
    statements.push(
      env.DB.prepare(
        "UPDATE audio_transcript_jobs SET state='pending',attempts=0,retry_at=0,lease_token=NULL,lease_until=NULL,error=NULL,updated_at=? WHERE media_id=? AND sha256=? AND state='failed'",
      ).bind(now, id, digest),
    );
  await env.DB.batch(statements);
  const job = await env.DB.prepare(
    "SELECT sha256,state FROM audio_transcript_jobs WHERE media_id=?",
  ).bind(id).first<{ sha256: string; state: string }>();
  if (job?.sha256 !== digest)
    return new Response("Audio identity conflict", { status: 409 });
  return Response.json({ mediaId: id, state: job.state }, { status: 202 });
}

export async function enqueueAudioTranscript(env: Env, id: string, retry = false) {
  if (!z.uuid().safeParse(id).success)
    return new Response("Invalid ID", { status: 400 });
  const object = await env.MEDIA.head(id);
  if (!object) return new Response("Not found", { status: 404 });
  return enqueueStoredAudio(env, id, object, retry);
}

/** Only one active lease across cron invocations; expired jobs can resume. */
export async function claimAudioTranscript(env: Env, now = Date.now()) {
  const token = crypto.randomUUID();
  await env.DB.prepare(
    "UPDATE audio_transcript_jobs SET state='failed',error='asr_retry_exhausted',lease_token=NULL,lease_until=NULL,updated_at=? WHERE attempts>=? AND ((state='pending' AND retry_at<=?) OR (state='running' AND lease_until<=?))",
  ).bind(now, transcriptMaxAttempts, now, now).run();
  return env.DB.prepare(
    "UPDATE audio_transcript_jobs SET state='running',attempts=attempts+1,lease_token=?,lease_until=?,updated_at=? WHERE media_id=(SELECT media_id FROM audio_transcript_jobs WHERE attempts<? AND ((state='pending' AND retry_at<=?) OR (state='running' AND lease_until<=?)) AND NOT EXISTS (SELECT 1 FROM audio_transcript_jobs active WHERE active.state='running' AND active.lease_until>?) ORDER BY CASE WHEN retry_at=0 THEN updated_at ELSE retry_at END,media_id LIMIT 1) RETURNING media_id,sha256,attempts,lease_token",
  ).bind(token, now + leaseMs, now, transcriptMaxAttempts, now, now, now)
    .first<TranscriptJob>();
}

/** Only a current lease owner can release or fail its job. */
export async function failAudioTranscript(
  env: Env,
  job: TranscriptJob,
  error: string,
  permanent = false,
  now = Date.now(),
) {
  const code = /^asr_[a-z0-9_]{1,64}$/.test(error)
    ? error
    : "asr_failed";
  return env.DB.prepare(
    "UPDATE audio_transcript_jobs SET state=?,retry_at=?,error=?,lease_token=NULL,lease_until=NULL,updated_at=? WHERE media_id=? AND sha256=? AND state='running' AND lease_token=? AND lease_until>?",
  ).bind(
    permanent || job.attempts >= transcriptMaxAttempts ? "failed" : "pending",
    now + Math.min(3600000, 60000 * 2 ** job.attempts),
    code,
    now,
    job.media_id,
    job.sha256,
    job.lease_token,
    now,
  ).run();
}
