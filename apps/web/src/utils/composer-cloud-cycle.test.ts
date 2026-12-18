import { describe, it, expect, vi } from "vitest";
import { createComposerCloudScheduler } from "./composer-cloud-cycle";
const snapshot = {
  id: "current" as const,
  draft: { title: "", body: "", tags: "", document: null },
  attachments: [],
};
describe("composer cloud scheduler", () => {
  it("coalesces typing bursts and cancels pending work", async () => {
    vi.useFakeTimers();
    try {
      const run = vi.fn(async () => {});
      const scheduler = createComposerCloudScheduler(run, vi.fn());
      scheduler.schedule({ ...snapshot, revision: "a" });
      await vi.advanceTimersByTimeAsync(1000);
      scheduler.schedule({ ...snapshot, revision: "b" });
      await vi.advanceTimersByTimeAsync(1999);
      expect(run).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      expect(run).toHaveBeenCalledWith(
        { ...snapshot, revision: "b" },
        expect.any(Function),
      );
      scheduler.schedule(snapshot);
      scheduler.cancel();
      await vi.advanceTimersByTimeAsync(2000);
      expect(run).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
