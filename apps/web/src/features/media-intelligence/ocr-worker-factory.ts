import type { OcrWorker, OcrWorkerFactory } from './tesseract-provider';

export interface OcrEngine {
  createWorker(languages: string[]): Promise<OcrWorker>;
}

/** Load the engine only when the first image needs recognition. */
export function createLazyOcrWorkerFactory(
  loadEngine: () => Promise<OcrEngine>,
): OcrWorkerFactory {
  let engine: Promise<OcrEngine> | undefined;
  return async (languages) => {
    engine ??= loadEngine().catch((error: unknown) => {
      engine = undefined;
      throw error;
    });
    return (await engine).createWorker([...languages]);
  };
}
