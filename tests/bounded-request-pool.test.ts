import { describe, expect, it } from "vitest";
import { BoundedRequestPool } from "../apps/web/src/utils/request-pool";

function gate() {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, release };
}

describe("BoundedRequestPool", () => {
  it("deduplicates consumers and preserves work after one cancels", async () => {
    const pool = new BoundedRequestPool<number>(1);
    const first = new AbortController();
    const second = new AbortController();
    const work = gate();
    let calls = 0;
    const task = async () => {
      calls++;
      await work.promise;
      return 42;
    };
    const a = pool.run("same", task, first.signal);
    const b = pool.run("same", task, second.signal);
    first.abort();
    expect(await a).toBeUndefined();
    work.release();
    expect(await b).toBe(42);
    expect(calls).toBe(1);
  });

  it("prioritizes queued work and skips abandoned requests", async () => {
    const pool = new BoundedRequestPool<number>(1);
    const signal = new AbortController().signal;
    const abandoned = new AbortController();
    const work = gate();
    const order: string[] = [];
    const first = pool.run(
      "first",
      async () => {
        await work.promise;
        return 1;
      },
      signal,
    );
    const low = pool.run(
      "low",
      async () => {
        order.push("low");
        return 2;
      },
      signal,
    );
    const skip = pool.run(
      "skip",
      async () => {
        order.push("skip");
        return 3;
      },
      abandoned.signal,
    );
    const high = pool.run(
      "high",
      async () => {
        order.push("high");
        return 4;
      },
      signal,
      10,
    );
    abandoned.abort();
    work.release();
    await Promise.all([first, low, skip, high]);
    expect(order).toEqual(["high", "low"]);
    expect(await skip).toBeUndefined();
  });

  it("aborts active work when the final consumer leaves", async () => {
    const pool = new BoundedRequestPool<number>(1);
    const consumer = new AbortController();
    const started = gate();
    let shared: AbortSignal | undefined;
    const result = pool.run(
      "active",
      async (signal) => {
        shared = signal;
        started.release();
        await new Promise<void>((resolve) =>
          signal.addEventListener("abort", () => resolve(), { once: true }),
        );
        return 1;
      },
      consumer.signal,
    );
    await started.promise;
    consumer.abort();
    expect(await result).toBeUndefined();
    expect(shared?.aborted).toBe(true);
  });
});
