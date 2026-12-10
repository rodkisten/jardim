import type { OcrQueueExecutor } from './ocr-queue-executor';

/** Resume persisted jobs on foreground entry and periodically check retry deadlines. */
export function startOcrScheduler(
  executor: OcrQueueExecutor,
  onError: (error: unknown) => void,
  intervalMs = 5000,
): () => void {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = false;

  const schedule = (delay: number) => {
    if (controller.signal.aborted || document.visibilityState !== 'visible') return;
    clearTimeout(timer);
    timer = setTimeout(() => { void tick(); }, delay);
  };

  const tick = async () => {
    if (running || controller.signal.aborted || document.visibilityState !== 'visible') return;
    running = true;
    let delay = intervalMs;
    try {
      if (await executor.runNext(controller.signal)) delay = 0;
    } catch (error) {
      if (!controller.signal.aborted) onError(error);
    } finally {
      running = false;
      schedule(delay);
    }
  };

  const wake = () => {
    clearTimeout(timer);
    schedule(0);
  };

  document.addEventListener('visibilitychange', wake);
  window.addEventListener('online', wake);
  schedule(0);

  return () => {
    controller.abort();
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', wake);
    window.removeEventListener('online', wake);
  };
}
