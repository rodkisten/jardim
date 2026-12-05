import { useEffect, useState } from 'react';
import { z } from 'zod';
import { composer } from '../../../utils/composer-store';
import { draftMediaId } from '../../../utils/composer-cloud-media';
import { mediaTime } from '../../../utils/waveform';
import { readRemoteTranscript } from './transcript-sync';
import type { Transcript } from './transcription';

const segment = z.object({
  text: z.string(),
  start: z.number().nonnegative().optional(),
  timestamp: z.tuple([z.number().nonnegative(), z.number().nullable()]).optional(),
});

export function PublishedTranscript({ id, url, time, onSeek }: {
  id: string; url: string; time: number; onSeek: (seconds: number) => void;
}) {
  const [value, setValue] = useState<Transcript>();
  useEffect(() => {
    const controller = new AbortController();
    setValue(undefined);
    void (async () => {
      const remote = await readRemoteTranscript(id, controller.signal).catch(() => undefined);
      if (controller.signal.aborted) return;
      if (remote) { setValue(remote); return; }
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) return;
      const key = await draftMediaId(await response.blob());
      const local = await composer.transcripts.get(key);
      const saved = local ?? await readRemoteTranscript(key, controller.signal).catch(() => undefined);
      if (!controller.signal.aborted) setValue(saved);
    })().catch(() => undefined);
    return () => controller.abort();
  }, [id, url]);
  if (!value) return null;
  const segments = (value.segments ?? []).flatMap(item => {
    const parsed = segment.safeParse(item);
    if (!parsed.success) return [];
    const start = parsed.data.start ?? parsed.data.timestamp?.[0];
    return start === undefined ? [] : [{ start, text: parsed.data.text }];
  }).sort((a,b) => a.start - b.start);
  return (
    <details className="mt-3 border-t border-border pt-2 text-sm">
      <summary className="cursor-pointer font-medium">Transcrição</summary>
      <p className="mt-2 whitespace-pre-wrap break-words">{value.text || 'Nenhuma fala detectada.'}</p>
      {segments.length > 0 && <div className="mt-2 space-y-1">
        {segments.map((item, index) => (
          <button key={index} type="button" onClick={() => onSeek(item.start)}
            className={'flex w-full gap-2 rounded p-2 text-left ' + (time >= item.start && time < (segments[index + 1]?.start ?? Infinity) ? 'bg-primary/10' : 'hover:bg-muted')}>
            <span className="shrink-0 tabular-nums text-primary">{mediaTime(item.start)}</span>
            <span>{item.text}</span>
          </button>
        ))}
      </div>}
    </details>
  );
}
