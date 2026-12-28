import { ocrSearchExpression } from './image-ocr';

export type AudioHit = {
  mediaId: string;
  segmentId: number;
  startMs: number;
  endMs: number;
  snippet: string;
  score: number;
};

/** Query persisted transcript segments with original text and playback offsets. */
export async function searchAudioTranscripts(db: D1Database, url: URL) {
  const query = ocrSearchExpression((url.searchParams.get('q') ?? '').slice(0, 500));
  if (!query) return [];
  const rows = await db.prepare(
    "SELECT s.media_id AS mediaId, s.id AS segmentId, s.start_ms AS startMs, s.end_ms AS endMs, snippet(audio_transcript_search, 0, '', '', '…', 24) AS snippet, bm25(audio_transcript_search) AS score FROM audio_transcript_search JOIN audio_transcript_segments s ON s.id=audio_transcript_search.rowid JOIN audio_transcripts t ON t.media_id=s.media_id WHERE audio_transcript_search MATCH ? ORDER BY score, s.id LIMIT 50",
  ).bind(query).all<AudioHit>();
  return rows.results;
}
