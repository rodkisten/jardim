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

type QueuedRequest<T> = {
  priority: number;
  start: () => void;
  promise: Promise<T>;
  consumers: Set<symbol>;
  controller: AbortController;
};

export class BoundedRequestPool<T> {
  private readonly requests = new Map<string, QueuedRequest<T>>();
  private readonly queue: QueuedRequest<T>[] = [];
  private active = 0;

  constructor(private readonly concurrency = 4) {}

  hasPending(key: string) {
    return this.requests.has(key);
  }

  private drain() {
    while (this.active < this.concurrency && this.queue.length) {
      this.queue.sort((a, b) => b.priority - a.priority);
      this.queue.shift()?.start();
    }
  }

  run(
    key: string,
    task: (signal: AbortSignal) => Promise<T>,
    signal: AbortSignal,
    priority = 0,
  ): Promise<T | undefined> {
    if (signal.aborted) return Promise.resolve(undefined);
    let request = this.requests.get(key);
    if (!request) {
      const controller = new AbortController();
      let resolve!: (value: T | PromiseLike<T>) => void;
      let reject!: (reason?: unknown) => void;
      const promise = new Promise<T>((yes, no) => {
        resolve = yes;
        reject = no;
      });
      const entry: QueuedRequest<T> = {
        priority,
        promise,
        controller,
        consumers: new Set(),
        start: () => {
          this.active++;
          void Promise.resolve()
            .then(() => task(controller.signal))
            .then(resolve, reject)
            .finally(() => {
              this.active--;
              if (this.requests.get(key) === entry) this.requests.delete(key);
              this.drain();
            });
        },
      };
      request = entry;
      this.requests.set(key, entry);
      this.queue.push(entry);
    }
    const entry = request;
    entry.priority = Math.max(entry.priority, priority);
    const consumer = Symbol();
    entry.consumers.add(consumer);
    return new Promise<T | undefined>((resolve, reject) => {
      const cleanup = () => {
        signal.removeEventListener("abort", cancel);
        entry.consumers.delete(consumer);
      };
      const cancel = () => {
        cleanup();
        resolve(undefined);
        if (entry.consumers.size) return;
        const index = this.queue.indexOf(entry);
        if (index >= 0) this.queue.splice(index, 1);
        if (this.requests.get(key) === entry) this.requests.delete(key);
        entry.controller.abort();
      };
      signal.addEventListener("abort", cancel, { once: true });
      entry.promise.then(
        (value) => {
          cleanup();
          resolve(value);
        },
        (error) => {
          cleanup();
          reject(error);
        },
      );
      this.drain();
    });
  }
}
