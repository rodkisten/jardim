import { z } from "@rodkisten/jardim-contracts";

type TranscriptEnv = Env & { AUDIO_TRANSCRIPTION_ENABLED?: string };

export function audioTranscriptionEnabled(env: TranscriptEnv) {
  return String(env.AUDIO_TRANSCRIPTION_ENABLED) === "true";
}

/** Read only the transcript matching the currently stored immutable audio. */
export async function readAudioTranscript(env: TranscriptEnv, id: string) {
  if (!z.uuid().safeParse(id).success)
    return new Response("Invalid ID", { status: 400 });
  const source = await env.MEDIA.head(id);
  if (!source || !source.httpMetadata?.contentType?.startsWith("audio/"))
    return new Response("Not found", { status: 404 });
  const sha256 = source.customMetadata?.sha256;
  if (!sha256 || !/^[a-f0-9]{64}$/.test(sha256))
    return new Response("Missing content identity", { status: 409 });
  const enabled = audioTranscriptionEnabled(env);
  const header = await env.DB.prepare(
    "SELECT engine,language,created_at AS createdAt FROM audio_transcripts WHERE media_id=? AND sha256=?",
  ).bind(id, sha256).first<{ engine: string; language: string; createdAt: number }>();
  if (header) {
    const { results } = await env.DB.prepare(
      "SELECT s.ordinal,s.start_ms AS startMs,s.end_ms AS endMs,s.body FROM audio_transcript_segments s JOIN audio_transcripts t ON t.media_id=s.media_id WHERE t.media_id=? AND t.sha256=? ORDER BY s.ordinal LIMIT 4000",
    ).bind(id, sha256).all();
    return Response.json(
      { mediaId: id, state: "complete", enabled, ...header, segments: results },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }
  const job = await env.DB.prepare(
    "SELECT state,attempts,retry_at AS retryAt,error FROM audio_transcript_jobs WHERE media_id=? AND sha256=?",
  ).bind(id, sha256).first();
  return Response.json(
    { mediaId: id, enabled, ...(job ?? { state: "not_indexed" }) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
