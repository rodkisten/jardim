import { afterEach, expect, test, vi } from "vitest";
import {
  COMPOSER_CLOUD_DELAY,
  createComposerCloudScheduler,
} from "../apps/web/src/utils/composer-cloud-cycle";
import type { ComposerSnapshot } from "../apps/web/src/utils/composer-store";

const snapshot: ComposerSnapshot = {
  id: "current",
  draft: { title: "", body: "Draft", tags: "", document: null },
  attachments: [],
};

afterEach(() => vi.useRealTimers());

test("cancel invalidates a running generation and suppresses its late error", async () => {
  vi.useFakeTimers();
  let current: (() => boolean) | undefined;
  let rejectRun: ((error: Error) => void) | undefined;
  const onError = vi.fn();
  const scheduler = createComposerCloudScheduler((_value, guard) => {
    current = guard;
    return new Promise<void>((_resolve, reject) => {
      rejectRun = reject;
    });
  }, onError);
  scheduler.schedule(snapshot);
  await vi.advanceTimersByTimeAsync(COMPOSER_CLOUD_DELAY);
  expect(current?.()).toBe(true);
  scheduler.cancel();
  expect(current?.()).toBe(false);
  rejectRun?.(new Error("late failure"));
  await Promise.resolve();
  expect(onError).not.toHaveBeenCalled();
});

test("a new schedule invalidates the previous running generation immediately", async () => {
  vi.useFakeTimers();
  const guards: Array<() => boolean> = [];
  const scheduler = createComposerCloudScheduler(async (_value, guard) => {
    guards.push(guard);
  }, vi.fn());
  scheduler.schedule(snapshot);
  await vi.advanceTimersByTimeAsync(COMPOSER_CLOUD_DELAY);
  scheduler.schedule(snapshot);
  expect(guards[0]?.()).toBe(false);
  await vi.advanceTimersByTimeAsync(COMPOSER_CLOUD_DELAY);
  expect(guards[1]?.()).toBe(true);
  scheduler.cancel();
});
