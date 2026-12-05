import { transcribeCloud, type Transcript } from './transcription';
import { transcribeLocal } from './transcribe-local';
import type { LocalModel, LocalDevice } from './local-transcriber';

export type TranscriptionMode = 'auto' | 'cloud' | 'local';
export interface TranscriptionRequest {
  mode: TranscriptionMode;
  mediaId?: string;
  blob: Blob;
  model?: LocalModel;
  signal?: AbortSignal;
  onProgress?: (progress: unknown) => void;
}
export interface TranscriptionResult {
  transcript: Transcript;
  provider: 'cloud' | 'local';
  device?: LocalDevice;
  model?: LocalModel;
}

export async function runTranscription(request: TranscriptionRequest): Promise<TranscriptionResult> {
  const { mode, mediaId, blob, signal, onProgress } = request;
  signal?.throwIfAborted();
  if (mode !== 'local' && mediaId) {
    try {
      return { transcript: await transcribeCloud(mediaId, signal), provider: 'cloud' };
    } catch (error) {
      signal?.throwIfAborted();
      if (mode === 'cloud') throw error;
    }
  } else if (mode === 'cloud') {
    throw new Error('Envie o áudio antes de transcrever na nuvem');
  }
  const model = request.model ?? 'base';
  const devices: LocalDevice[] = typeof navigator !== 'undefined' && 'gpu' in navigator
    ? ['webgpu', 'wasm']
    : ['wasm'];
  let lastError: unknown;
  for (const device of devices) {
    signal?.throwIfAborted();
    try {
      const transcript = await transcribeLocal(blob, { model, device, onProgress }, signal);
      return { transcript, provider: 'local', device, model };
    } catch (error) {
      signal?.throwIfAborted();
      lastError = error;
    }
  }
  throw lastError ?? new Error('Nenhum motor de transcrição disponível');
}
