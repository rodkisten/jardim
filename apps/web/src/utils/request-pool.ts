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
