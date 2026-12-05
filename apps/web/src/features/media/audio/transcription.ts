import { z } from 'zod';

export const transcriptSchema = z.object({
  text: z.string(),
  vtt: z.string().optional(),
  segments: z.array(z.unknown()).optional(),
  edited: z.boolean().optional(),
});
export type Transcript = z.infer<typeof transcriptSchema>;
export type TranscriptionProvider = 'cloud' | 'local';
export interface LocalTranscriber {
  transcribe(audio: Float32Array, signal?: AbortSignal): Promise<Transcript>;
}

export async function transcribeCloud(id: string, signal?: AbortSignal): Promise<Transcript> {
  const response = await fetch(`/v2/media/${encodeURIComponent(id)}/transcription`, {
    method: 'POST',
    credentials: 'same-origin',
    signal,
  });
  if (!response.ok) throw new Error(`Transcrição indisponível (${response.status})`);
  return transcriptSchema.parse(await response.json());
}

// Whisper expects mono PCM at 16 kHz; preserve the original recording separately.
export async function decodeSpeech(blob: Blob): Promise<Float32Array> {
  const context = new AudioContext();
  try {
    const decoded = await context.decodeAudioData(await blob.arrayBuffer());
    const frames = Math.max(1, Math.ceil(decoded.duration * 16000));
    const offline = new OfflineAudioContext(1, frames, 16000);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start();
    const rendered = await offline.startRendering();
    return rendered.getChannelData(0).slice();
  } finally {
    await context.close();
  }
}
