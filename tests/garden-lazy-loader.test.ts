import { afterEach, describe, expect, it, vi } from 'vitest';
import { lazyWithPreload } from '../apps/web/src/features/garden-ui/lazy-with-preload';

const widget = { default: () => null };

afterEach(() => vi.useRealTimers());

describe('lazyWithPreload', () => {
  it('shares pending and successful imports', async () => {
    const load = vi.fn().mockResolvedValue(widget);
    const loader = lazyWithPreload(load);
    const first = loader.preload();
    expect(loader.preload()).toBe(first);
    await expect(first).resolves.toBe(widget);
    expect(loader.preload()).toBe(first);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('retries transient failures with bounded backoff', async () => {
    vi.useFakeTimers();
    const load = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockRejectedValueOnce(new Error('still offline'))
      .mockResolvedValue(widget);
    const loader = lazyWithPreload(load);
    const result = loader.preload();
    await vi.advanceTimersByTimeAsync(249);
    expect(load).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(load).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(499);
    expect(load).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);
    await expect(result).resolves.toBe(widget);
    expect(load).toHaveBeenCalledTimes(3);
  });

  it('renews the lazy identity after exhausting retries', async () => {
    vi.useFakeTimers();
    const load = vi.fn().mockRejectedValue(new Error('offline'));
    const loader = lazyWithPreload(load);
    const before = loader.Component({}).type;
    const result = expect(loader.preload()).rejects.toThrow('offline');
    await vi.advanceTimersByTimeAsync(750);
    await result;
    expect(load).toHaveBeenCalledTimes(3);
    expect(loader.Component({}).type).not.toBe(before);
    load.mockResolvedValue(widget);
    await expect(loader.preload()).resolves.toBe(widget);
    expect(load).toHaveBeenCalledTimes(4);
  });
});
