import { pipeline, env } from '@huggingface/transformers';
import type { LocalModel, LocalDevice } from './local-transcriber';

const models: Record<LocalModel, string> = {
  base: 'onnx-community/whisper-base',
  small: 'onnx-community/whisper-small',
  turbo: 'onnx-community/whisper-large-v3-turbo',
};

env.allowLocalModels = false;
env.useBrowserCache = true;

interface Job {
  type: 'transcribe';
  audio: Float32Array;
  model: LocalModel;
  device: LocalDevice;
}

self.onmessage = async ({ data }: MessageEvent<Job>) => {
  if (data.type !== 'transcribe') return;
  try {
    const recognizer = await pipeline('automatic-speech-recognition', models[data.model], {
      device: data.device,
      dtype: data.device === 'webgpu' ? 'fp16' : 'q8',
      progress_callback: (progress) => self.postMessage({ type: 'progress', progress }),
    });
    try {
      const output = await recognizer(data.audio, {
        task: 'transcribe',
        return_timestamps: true,
        chunk_length_s: 30,
        stride_length_s: 5,
      });
      const result = Array.isArray(output) ? output[0] : output;
      if (!result) throw new Error('Resultado vazio');
      self.postMessage({
        type: 'result',
        result: { text: result.text, segments: result.chunks ?? [] },
      });
    } finally {
      await recognizer.dispose();
    }
  } catch (error) {
    self.postMessage({ type: 'error', message: error instanceof Error ? error.message : String(error) });
  }
};
