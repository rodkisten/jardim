import { enqueueStoredAudio } from "./audio-transcript-queue";
import { audioTranscriptionEnabled } from "./audio-transcript-read";
import { processAudioTranscript } from "./audio-transcript-worker";

const pageSize = 50;
const interval = 24 * 60 * 60 * 1000;

/** Guard the durable scan cursor and do not recreate existing jobs. */
export async function backfillAudioTranscripts(env: Env, now = Date.now()) {
  const state = await env.DB.prepare(
    "SELECT cursor,next_scan_at,updated_at FROM audio_transcript_backfill WHERE id=1",
  ).first<{ cursor: string | null; next_scan_at: number; updated_at: number }>();
  if (!state || state.next_scan_at > now) return;
  const page = await env.MEDIA.list({
    limit: pageSize,
    ...(state.cursor ? { cursor: state.cursor } : {}),
    include: ["httpMetadata", "customMetadata"],
  });
  for (const object of page.objects) {
    if (!object.httpMetadata?.contentType?.startsWith("audio/")) continue;
    await enqueueStoredAudio(env, object.key, object);
  }
  await env.DB.prepare(
    "UPDATE audio_transcript_backfill SET cursor=?,next_scan_at=?,updated_at=? WHERE id=1 AND updated_at=?",
  ).bind(page.truncated ? page.cursor : null, page.truncated ? now : now + interval, now, state.updated_at).run();
}

/** Disable processing until the private ASR service is provisioned. */
export async function runAudioTranscripts(
  env: Env & {
    AUDIO_TRANSCRIPTION_ENABLED?: string;
    AUDIO_TRANSCRIPTION_BACKFILL_ENABLED?: string;
  },
) {
  if (!audioTranscriptionEnabled(env)) return false;
  // Permit an explicit new upload smoke test without scanning historical recordings.
  if (String(env.AUDIO_TRANSCRIPTION_BACKFILL_ENABLED) === "true") {
    try {
      await backfillAudioTranscripts(env);
    } catch {
      console.warn("audio.transcript_backfill_failed");
    }
  }
  return processAudioTranscript(env);
}
