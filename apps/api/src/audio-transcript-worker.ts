import {
  claimAudioTranscript,
  failAudioTranscript,
  type TranscriptJob,
} from "./audio-transcript-queue";
import { persistAudioTranscript } from "./audio-transcript-persist";
import { recognizeOrbAudio } from "./audio-transcript-transport";

const permanent = new Set([
  "asr_invalid_source",
  "asr_staging_conflict",
  "asr_invalid_result",
  "asr_result_too_large",
  "asr_remote_http_415",
  "asr_remote_http_422",
]);

/** One leased recognition per invocation, with sanitized bounded failure codes. */
export async function processAudioTranscript(
  env: Env,
  recognize: (env: Env, job: TranscriptJob) => Promise<unknown> =
    recognizeOrbAudio,
) {
  const job = await claimAudioTranscript(env);
  if (!job) return false;
  try {
    const result = await recognize(env, job);
    await persistAudioTranscript(env.DB, job, result);
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "";
    const code = /^asr_[a-z0-9_]{1,64}$/.test(message)
      ? message
      : "asr_failed";
    if (code !== "asr_lease_lost")
      await failAudioTranscript(env, job, code, permanent.has(code));
    console.warn("audio.transcript_failed", { code, attempts: job.attempts });
  }
  return true;
}
