import { transcriptSchema, type LocalTranscriber, type Transcript } from './transcription';

export type LocalModel = 'base' | 'small' | 'turbo';
export type LocalDevice = 'webgpu' | 'wasm';
export interface LocalOptions {
  model: LocalModel;
  device: LocalDevice;
  onProgress?: (progress: unknown) => void;
}

// The worker factory keeps model loading separate from the editor and allows isolated tests.
export function createLocalTranscriber(
  createWorker: () => Worker,
  options: LocalOptions,
): LocalTranscriber {
  return {
    async transcribe(audio, signal): Promise<Transcript> {
      signal?.throwIfAborted();
      const worker = createWorker();
      return new Promise((resolve, reject) => {
        const cleanup = () => {
          signal?.removeEventListener('abort', abort);
          worker.terminate();
        };
        const abort = () => {
          cleanup();
          reject(signal?.reason ?? new DOMException('Cancelado', 'AbortError'));
        };
        signal?.addEventListener('abort', abort, { once: true });
        worker.onerror = (event) => {
          cleanup();
          reject(new Error(event.message || 'Falha no transcritor local'));
        };
        worker.onmessage = ({ data }) => {
          if (data?.type === 'progress') {
            options.onProgress?.(data.progress);
            return;
          }
          cleanup();
          if (data?.type === 'result') {
            const parsed = transcriptSchema.safeParse(data.result);
            if (parsed.success) resolve(parsed.data);
            else reject(new Error('Transcrição inválida'));
          } else reject(new Error(typeof data?.message === 'string' ? data.message : 'Falha na transcrição local'));
        };
        const samples = audio.slice();
        try {
          worker.postMessage({
            type: 'transcribe',
            audio: samples,
            model: options.model,
            device: options.device,
          }, [samples.buffer]);
        } catch (error) {
          cleanup();
          reject(error);
        }
      });
    },
  };
}
