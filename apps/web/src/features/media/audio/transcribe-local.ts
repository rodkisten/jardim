import { createLocalTranscriber, type LocalOptions } from './local-transcriber';
import { decodeSpeech, type Transcript } from './transcription';

export async function transcribeLocal(
  blob: Blob,
  options: LocalOptions,
  signal?: AbortSignal,
): Promise<Transcript> {
  signal?.throwIfAborted();
  const audio = await decodeSpeech(blob);
  signal?.throwIfAborted();
  const engine = createLocalTranscriber(
    () => new Worker(new URL('./transcription.worker.ts', import.meta.url), { type: 'module' }),
    options,
  );
  return engine.transcribe(audio, signal);
}
