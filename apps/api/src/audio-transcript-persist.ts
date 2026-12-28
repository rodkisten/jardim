import { z } from "@rodkisten/jardim-contracts";
import type { TranscriptJob } from "./audio-transcript-queue";

const segment = z.object({
  ordinal: z.number().int().min(0).max(3999),
  startMs: z.number().int().min(0).max(1800000),
  endMs: z.number().int().positive().max(1800000),
  body: z.string().min(1).max(32000),
});

const transcript = z.object({
  schemaVersion: z.literal(1),
  engine: z.literal("faster-whisper"),
  language: z.string().regex(/^[a-z]{2,8}$/),
  segments: z.array(segment).max(4000),
});

export type AudioTranscript = z.infer<typeof transcript>;

export function parseAudioTranscript(input: unknown): AudioTranscript {
  const parsed = transcript.safeParse(input);
  if (!parsed.success) throw Error("asr_invalid_result");
  const result = parsed.data;
  if (
    result.segments.some(
      (s, index) =>
        s.ordinal !== index ||
        s.endMs <= s.startMs ||
        !s.body.trim(),
    )
  )
    throw Error("asr_invalid_result");
  if (new TextEncoder().encode(JSON.stringify(result)).length > 512000)
    throw Error("asr_result_too_large");
  return result;
}

const activeLease =
  "EXISTS (SELECT 1 FROM audio_transcript_jobs WHERE media_id=? AND sha256=? AND state='running' AND lease_token=? AND lease_until>?)";
const matchingTranscript =
  "EXISTS (SELECT 1 FROM audio_transcripts WHERE media_id=? AND sha256=?)";

/** Persist the parent, segments, FTS triggers and completion in one D1 transaction.
 * A stale worker cannot replace a newer transcript or publish partial results.
 */
export async function persistAudioTranscript(
  db: D1Database,
  job: TranscriptJob,
  input: unknown,
  now = Date.now(),
) {
  const result = parseAudioTranscript(input);
  const lease = [job.media_id, job.sha256, job.lease_token, now] as const;
  const identity = [job.media_id, job.sha256] as const;
  const writes = await db.batch([
    db.prepare(
      "INSERT INTO audio_transcripts(media_id,sha256,engine,language,created_at) SELECT ?,?,?,?,? WHERE " +
        activeLease +
        " ON CONFLICT(media_id) DO UPDATE SET engine=excluded.engine,language=excluded.language,created_at=excluded.created_at WHERE audio_transcripts.sha256=excluded.sha256",
    ).bind(...identity, result.engine, result.language, now, ...lease),
    db.prepare(
      "DELETE FROM audio_transcript_segments WHERE media_id=? AND " +
        activeLease +
        " AND " +
        matchingTranscript,
    ).bind(job.media_id, ...lease, ...identity),
    db.prepare(
      "INSERT INTO audio_transcript_segments(media_id,ordinal,start_ms,end_ms,body) SELECT ?,json_extract(value,'$.ordinal'),json_extract(value,'$.startMs'),json_extract(value,'$.endMs'),json_extract(value,'$.body') FROM json_each(?) WHERE " +
        activeLease +
        " AND " +
        matchingTranscript,
    ).bind(job.media_id, JSON.stringify(result.segments), ...lease, ...identity),
    db.prepare(
      "UPDATE audio_transcript_jobs SET state='complete',lease_token=NULL,lease_until=NULL,error=NULL,updated_at=? WHERE media_id=? AND sha256=? AND state='running' AND lease_token=? AND lease_until>? AND " +
        matchingTranscript,
    ).bind(now, ...lease, ...identity),
  ]);
  if (writes[3]?.meta.changes !== 1) throw Error("asr_lease_lost");
}
