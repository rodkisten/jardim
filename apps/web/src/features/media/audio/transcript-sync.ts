import { composer } from '../../../utils/composer-store';
import { transcriptSchema, type Transcript } from './transcription';

const endpoint = (id: string) => '/v2/media/' + encodeURIComponent(id) + '/transcription';
export async function readRemoteTranscript(id: string, signal?: AbortSignal): Promise<Transcript | undefined> {
  const response = await fetch(endpoint(id), { credentials: 'same-origin', signal, cache: 'no-store' });
  if (response.status === 404) return undefined;
  if (!response.ok) throw new Error('Transcrição remota indisponível');
  return transcriptSchema.parse(await response.json());
}
let active: Promise<void> | undefined;
export function flushTranscripts(): Promise<void> {
  if (active) return active;
  active = (async () => {
    const rows = await composer.transcripts.toArray();
    for (const row of rows.filter(item => item.pending)) {
      try {
        const response = await fetch(endpoint(row.id), {
          method: 'PUT', credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: row.text, segments: row.segments, vtt: row.vtt, edited: row.edited ?? false }),
          signal: AbortSignal.timeout(15000),
        });
        if (!response.ok) continue;
        await composer.transaction('rw', composer.transcripts, async () => {
          const current = await composer.transcripts.get(row.id);
          if (current?.updatedAt === row.updatedAt && current.text === row.text)
            await composer.transcripts.update(row.id, { pending: false });
        });
      } catch { /* Keep pending edits for the next retry. */ }
    }
  })().finally(() => { active = undefined; });
  return active;
}
