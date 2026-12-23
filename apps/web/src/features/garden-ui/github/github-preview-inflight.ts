type Loader<T> = (signal: AbortSignal) => Promise<T>;

interface Entry {
  controller: AbortController;
  promise: Promise<unknown>;
  consumers: number;
  settled: boolean;
}

function abortReason(signal: AbortSignal): unknown {
  return signal.reason ?? new DOMException("Aborted", "AbortError");
}

export class GitHubPreviewInflight {
  private readonly entries = new Map<string, Entry>();

  run<T>(key: string, load: Loader<T>, signal?: AbortSignal): Promise<T> {
    if (signal?.aborted) {
      return Promise.reject(abortReason(signal));
    }

    let entry = this.entries.get(key);

    if (!entry || entry.controller.signal.aborted) {
      entry = this.create(key, load);
    }

    return this.subscribe<T>(key, entry, signal);
  }

  private create<T>(key: string, load: Loader<T>): Entry {
    const controller = new AbortController();

    const promise = Promise.resolve().then(() => {
      controller.signal.throwIfAborted();
      return load(controller.signal);
    });

    const entry: Entry = {
      controller,
      promise,
      consumers: 0,
      settled: false,
    };

    this.entries.set(key, entry);

    const finish = () => {
      entry.settled = true;

      if (this.entries.get(key) === entry) {
        this.entries.delete(key);
      }
    };

    void promise.then(finish, finish);

    return entry;
  }

  private release(key: string, entry: Entry): void {
    entry.consumers -= 1;

    if (entry.consumers !== 0 || entry.settled) {
      return;
    }

    if (this.entries.get(key) === entry) {
      this.entries.delete(key);
    }

    entry.controller.abort();
  }

  private subscribe<T>(
    key: string,
    entry: Entry,
    signal?: AbortSignal,
  ): Promise<T> {
    entry.consumers += 1;

    return new Promise<T>((resolve, reject) => {
      let finished = false;

      const cleanup = () => {
        if (finished) return false;

        finished = true;

        signal?.removeEventListener("abort", onAbort);

        entry.controller.signal.removeEventListener("abort", onSharedAbort);

        this.release(key, entry);

        return true;
      };

      const onAbort = () => {
        if (cleanup() && signal) {
          reject(abortReason(signal));
        }
      };

      const onSharedAbort = () => {
        if (cleanup()) {
          reject(abortReason(entry.controller.signal));
        }
      };

      signal?.addEventListener("abort", onAbort, { once: true });

      entry.controller.signal.addEventListener("abort", onSharedAbort, {
        once: true,
      });

      void entry.promise.then(
        (value) => {
          if (cleanup()) resolve(value as T);
        },
        (error: unknown) => {
          if (cleanup()) reject(error);
        },
      );

      if (signal?.aborted) onAbort();
    });
  }

  clear(): void {
    const entries = [...this.entries.values()];

    this.entries.clear();

    for (const entry of entries) {
      entry.controller.abort();
    }
  }

  stats() {
    let consumers = 0;

    for (const entry of this.entries.values()) {
      consumers += entry.consumers;
    }

    return {
      requests: this.entries.size,
      consumers,
    };
  }
}
