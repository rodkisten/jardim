export class RequestPool<T> {
  private readonly pending = new Map<string, Promise<T>>();
  run(key: string, task: () => Promise<T>): Promise<T> {
    const existing = this.pending.get(key);
    if (existing) return existing;
    const request = Promise.resolve()
      .then(task)
      .finally(() => this.pending.delete(key));
    this.pending.set(key, request);
    return request;
  }
}
export function isFresh(updatedAt: number, ttl: number, now = Date.now()) {
  return now >= updatedAt && now - updatedAt < ttl;
}

export class BoundedRequestPool<T> {
  private readonly requests = new RequestPool<T>();
  private readonly queue: Array<() => void> = [];
  private active = 0;

  constructor(private readonly concurrency = 4) {}

  run(key: string, task: () => Promise<T>): Promise<T> {
    return this.requests.run(key, async () => {
      await new Promise<void>((resolve) => {
        const start = () => {
          this.active++;
          resolve();
        };
        if (this.active < this.concurrency) start();
        else this.queue.push(start);
      });
      try {
        return await task();
      } finally {
        this.active--;
        this.queue.shift()?.();
      }
    });
  }
}
