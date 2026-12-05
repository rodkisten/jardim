import { useEffect, useState } from 'react';
import { Button } from '@rodkisten/girassol/react';
import { draftMediaId } from '../../../utils/composer-cloud-media';
import { runTranscription, type TranscriptionMode } from './transcription-engine';
import type { LocalModel } from './local-transcriber';

export function AudioTranscript({ blob }: { blob: Blob }) {
  const [mode, setMode] = useState<TranscriptionMode>('auto');
  const [model, setModel] = useState<LocalModel>('base');
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<'running' | 'done' | 'error'>('running');
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    setState('running');
    setError('');
    setText('');
    void (async () => {
      try {
        const mediaId = await draftMediaId(blob);
        const result = await runTranscription({
          blob, mediaId, mode, model, signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setText(result.transcript.text);
          setState('done');
        }
      } catch (cause) {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : 'Falha na transcrição');
          setState('error');
        }
      }
    })();
    return () => controller.abort();
  }, [blob, mode, model, attempt]);
  return (
    <section className="mt-2 space-y-2 text-xs">
      <label className="block">Transcrição
        <select className="block w-full rounded border bg-background p-1 text-base" value={mode}
          onChange={(event) => setMode(event.target.value as TranscriptionMode)}>
          <option value="auto">Automática</option>
          <option value="cloud">Nuvem</option>
          <option value="local">Local</option>
        </select>
      </label>
      {mode !== 'cloud' && <label className="block">Modelo local
        <select className="block w-full rounded border bg-background p-1 text-base" value={model}
          onChange={(event) => setModel(event.target.value as LocalModel)}>
          <option value="base">Base</option>
          <option value="small">Small</option>
          <option value="turbo">Large V3 Turbo</option>
        </select>
      </label>}
      {state === 'running' && <p role="status">Transcrevendo áudio…</p>}
      {state === 'done' && <p className="whitespace-pre-wrap break-words">{text || 'Nenhuma fala detectada.'}</p>}
      {state === 'error' && <p role="alert">{error}</p>}
      {state === 'error' && <Button type="button" size="sm" variant="outline" onClick={() => setAttempt(n => n + 1)}>Tentar novamente</Button>}
    </section>
  );
}
