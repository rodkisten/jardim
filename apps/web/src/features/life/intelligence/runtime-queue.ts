type Job = {
  key: string;
  entryId: string;
  controller: AbortController;
  run: (controller: AbortController) => Promise<number[]>;
  promise: Promise<number[]>;
  resolve: (values: number[]) => void;
  reject: (error: Error) => void;
};

export class RuntimeQueue {
  private readonly pending = new Map<string, Job>();
  private active?: Job;

  constructor(private readonly limit: number) {}

  get size() {
    return this.pending.size;
  }

  enqueue(key: string, entryId: string, run: Job["run"]): Promise<number[]> {
    const previous = this.pending.get(key);
    if (previous) return previous.promise;
    if (this.size >= this.limit) {
      return Promise.reject(new Error("LIFE runtime queue full"));
    }
    let resolve!: Job["resolve"];
    let reject!: Job["reject"];
    const promise = new Promise<number[]>((done, fail) => {
      resolve = done;
      reject = fail;
    });
    this.pending.set(key, {
      key,
      entryId,
      run,
      promise,
      resolve,
      reject,
      controller: new AbortController(),
    });
    this.pump();
    return promise;
  }

  private pump() {
    if (this.active) return;
    const next = this.pending.values().next().value;
    if (!next) return;
    this.active = next;
    void this.execute(next);
  }

  private async execute(job: Job) {
    try {
      const values = await job.run(job.controller);
      job.controller.signal.throwIfAborted();
      job.resolve(values);
    } catch {
      job.reject(new Error("LIFE runtime job failed"));
    } finally {
      this.pending.delete(job.key);
      this.active = undefined;
      this.pump();
    }
  }

  private cancel(job: Job) {
    job.controller.abort();
    job.reject(new Error("LIFE runtime job cancelled"));
    if (job !== this.active) this.pending.delete(job.key);
  }

  forget(entryId: string) {
    for (const job of this.pending.values()) {
      if (job.entryId === entryId) this.cancel(job);
    }
  }

  clear() {
    for (const job of this.pending.values()) this.cancel(job);
  }
}
