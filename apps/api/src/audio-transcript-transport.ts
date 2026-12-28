import type { TranscriptJob } from "./audio-transcript-queue";

type AsrEnv = Env & {
  ORB_MEDIA?: R2Bucket;
  ORB_MEDIA_API?: Fetcher;
  ORB_MEDIA_TOKEN?: string;
};

const formats = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/ogg",
  "audio/mpeg",
  "audio/wav",
  "audio/aac",
]);

async function stageAudio(env: AsrEnv, job: TranscriptJob) {
  const bucket = env.ORB_MEDIA;
  if (!bucket) throw Error("asr_binding_unavailable");
  const source = await env.MEDIA.head(job.media_id);
  if (!source) throw Error("asr_source_unavailable");
  const contentType = source.httpMetadata?.contentType ?? "";
  if (
    source.customMetadata?.sha256 !== job.sha256 ||
    !formats.has(contentType) ||
    source.size <= 0 ||
    source.size > 12 * 1024 * 1024
  )
    throw Error("asr_invalid_source");
  const key = "originals/tenants/jardim/asr/" + job.sha256;
  if (!(await bucket.head(key))) {
    const audio = await env.MEDIA.get(job.media_id);
    if (!audio) throw Error("asr_source_unavailable");
    try {
      if (audio.etag !== source.etag || audio.customMetadata?.sha256 !== job.sha256)
        throw Error("asr_invalid_source");
      await bucket.put(key, audio.body, {
        onlyIf: { etagDoesNotMatch: "*" },
        httpMetadata: { contentType },
        customMetadata: { sha256: job.sha256 },
      });
    } finally {
      if (!audio.body.locked) await audio.body.cancel().catch(() => undefined);
    }
  }
  const staged = await bucket.head(key);
  if (
    !staged ||
    staged.customMetadata?.sha256 !== job.sha256 ||
    staged.size !== source.size ||
    staged.httpMetadata?.contentType !== contentType
  )
    throw Error("asr_staging_conflict");
  return { key, etag: source.etag };
}

async function readResult(response: Response): Promise<unknown> {
  const reader = response.body?.getReader();
  if (!reader) throw Error("asr_invalid_result");
  let size = 0;
  let raw = "";
  const decoder = new TextDecoder();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 512000) throw Error("asr_result_too_large");
      raw += decoder.decode(value, { stream: true });
    }
    return JSON.parse(raw + decoder.decode());
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

/** Only the private media binding receives the tenant token and audio key. */
export async function recognizeOrbAudio(env: AsrEnv, job: TranscriptJob) {
  const { ORB_MEDIA_API, ORB_MEDIA_TOKEN } = env;
  if (!ORB_MEDIA_API || !ORB_MEDIA_TOKEN)
    throw Error("asr_binding_unavailable");
  const { key, etag } = await stageAudio(env, job);
  const response = await ORB_MEDIA_API.fetch(
    new Request("https://media.migos.club/v1/audio/transcribe", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + ORB_MEDIA_TOKEN,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ key }),
      redirect: "manual",
      signal: AbortSignal.timeout(115000),
    }),
  );
  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);
    throw Error("asr_remote_http_" + response.status);
  }
  const result = await readResult(response);
  const current = await env.MEDIA.head(job.media_id);
  if (current?.etag !== etag || current.customMetadata?.sha256 !== job.sha256)
    throw Error("asr_invalid_source");
  return result;
}
