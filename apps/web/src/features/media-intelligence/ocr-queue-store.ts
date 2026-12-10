import Dexie, { type Table } from 'dexie';

export interface OcrJob {
  id: string;
  assetId: string;
  contentHash: string;
  image?: Blob;
  result?: import('./contracts').MediaIntelligenceResult<'ocr'>;
  languages: string[];
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  attempts: number;
  createdAt: number;
  updatedAt: number;
  leaseUntil?: number;
  leaseToken?: string;
  error?: string;
  retryAt?: number;
}

/** Separate database avoids coupling OCR migrations to note storage. */
export class OcrQueueStore extends Dexie {
  jobs!: Table<OcrJob, string>;

  constructor() {
    super('jardim-media-intelligence');
    this.version(1).stores({
      jobs: 'id, assetId, contentHash, status, createdAt, leaseUntil',
    });
  }

  async enqueue(job: Pick<OcrJob, 'id' | 'assetId' | 'contentHash' | 'image' | 'languages'>): Promise<void> {
    await this.transaction('rw', this.jobs, async () => {
      if (await this.jobs.get(job.id)) return;
      const now = Date.now();
      await this.jobs.add({ ...job, status: 'pending', attempts: 0, createdAt: now, updatedAt: now });
    });
  }

  async claim(leaseMs = 120_000): Promise<OcrJob | undefined> {
    return this.transaction('rw', this.jobs, async () => {
      const now = Date.now();
      const job = await this.jobs.where('status').equals('pending').filter((item) => (item.retryAt ?? 0) <= now).first()
        ?? await this.jobs.where('leaseUntil').below(now).filter((item) => item.status === 'running').first();
      if (!job) return undefined;
      const claimed: OcrJob = {
        ...job,
        status: 'running',
        attempts: job.attempts + 1,
        updatedAt: now,
        leaseUntil: now + leaseMs,
        leaseToken: crypto.randomUUID(),
      };
      await this.jobs.put(claimed);
      return claimed;
    });
  }

  async renew(id: string, token: string, leaseMs = 120_000): Promise<boolean> {
    return this.transaction('rw', this.jobs, async () => {
      const job = await this.jobs.get(id);
      const now = Date.now();
      if (!job || job.status !== 'running' || job.leaseToken !== token || (job.leaseUntil ?? 0) <= now) return false;
      await this.jobs.update(id, { leaseUntil: now + leaseMs, updatedAt: now });
      return true;
    });
  }

  async settle(id: string, leaseToken: string, status: 'completed' | 'failed' | 'pending', error?: string, result?: import('./contracts').MediaIntelligenceResult<'ocr'>): Promise<boolean> {
    return this.transaction('rw', this.jobs, async () => {
      const job = await this.jobs.get(id);
      if (!job || job.status !== 'running' || job.leaseToken !== leaseToken || (job.leaseUntil ?? 0) <= Date.now()) return false;
      await this.jobs.put({ ...job, status, error, result, image: status === 'completed' ? undefined : job.image, retryAt: status === 'pending' ? Date.now() + Math.min(60_000, 1000 * 2 ** job.attempts) : undefined, updatedAt: Date.now(), leaseUntil: undefined, leaseToken: undefined });
      return true;
    });
  }
}
