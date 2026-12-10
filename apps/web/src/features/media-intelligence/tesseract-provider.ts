import type { MediaIntelligenceProvider, MediaIntelligenceRequest, MediaIntelligenceResult } from './contracts';

/** Adapter boundary keeps the OCR engine out of the initial application bundle. */
export interface OcrWorker {
  recognize(image: Blob): Promise<{ data: { text: string; confidence: number } }>;
  terminate(): Promise<unknown>;
}

export type OcrWorkerFactory = (languages: readonly string[]) => Promise<OcrWorker>;

export class TesseractProvider implements MediaIntelligenceProvider<'ocr'> {
  readonly id = 'tesseract';
  readonly version = '1';
  readonly execution = 'local' as const;
  readonly capabilities = ['ocr'] as const;
  private worker?: OcrWorker;
  private languageKey = '';
  private tail: Promise<unknown> = Promise.resolve();

  constructor(private readonly createWorker: OcrWorkerFactory) {}

  async isAvailable(): Promise<boolean> {
    return typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined';
  }

  analyze(
    capability: 'ocr',
    request: MediaIntelligenceRequest,
  ): Promise<MediaIntelligenceResult<'ocr'>> {
    const job = this.tail.then(() => this.recognize(capability, request));
    this.tail = job.catch(() => undefined);
    return job;
  }

  private async recognize(
    capability: 'ocr',
    request: MediaIntelligenceRequest,
  ): Promise<MediaIntelligenceResult<'ocr'>> {
    request.signal?.throwIfAborted();
    const languages = [...new Set(request.languages)].sort();
    const key = languages.join('+');
    if (!this.worker || this.languageKey !== key) {
      await this.reset();
      this.worker = await this.createWorker(languages);
      this.languageKey = key;
    }
    request.signal?.throwIfAborted();
    const worker = this.worker;
    const { data } = await worker.recognize(request.image);
    request.signal?.throwIfAborted();
    return {
      capability,
      providerId: this.id,
      providerVersion: this.version,
      assetId: request.assetId,
      contentHash: request.contentHash,
      payload: { text: data.text.trim(), confidence: data.confidence / 100 },
    };
  }

  private async reset(): Promise<void> {
    const worker = this.worker;
    this.worker = undefined;
    this.languageKey = '';
    await worker?.terminate();
  }

  async dispose(): Promise<void> {
    const job = this.tail.then(() => this.reset());
    this.tail = job.catch(() => undefined);
    await job;
  }
}
