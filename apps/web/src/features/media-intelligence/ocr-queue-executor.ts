import type { OcrQueueStore } from './ocr-queue-store';
import type { MediaProviderRegistry, ProviderPolicy } from './provider-registry';

export class OcrQueueExecutor {
  private active?: Promise<boolean>;

  constructor(
    private readonly store: OcrQueueStore,
    private readonly registry: MediaProviderRegistry,
    private readonly policy: ProviderPolicy = {},
  ) {}

  /** Concurrent callers share a single processing operation. */
  runNext(signal?: AbortSignal): Promise<boolean> {
    if (this.active) return this.active;
    this.active = this.process(signal).finally(() => {
      this.active = undefined;
    });
    return this.active;
  }

  private async process(signal?: AbortSignal): Promise<boolean> {
    signal?.throwIfAborted();
    const job = await this.store.claim();
    if (!job?.leaseToken) return false;
    const token = job.leaseToken;
    try {
      if (!job.image) throw new Error('Missing OCR image');
      const provider = await this.registry.resolve('ocr', this.policy);
      const result = await provider.analyze('ocr', {
        assetId: job.assetId,
        contentHash: job.contentHash,
        image: job.image,
        languages: job.languages,
        signal,
      });
      if (result.capability !== 'ocr' || result.contentHash !== job.contentHash || result.assetId !== job.assetId) {
        throw new Error('Invalid OCR provider result');
      }
      signal?.throwIfAborted();
      await this.store.settle(job.id, token, 'completed', undefined, result);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await this.store.settle(job.id, token, signal?.aborted || job.attempts < 3 ? 'pending' : 'failed', message);
    }
    return true;
  }
}
