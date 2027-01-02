import { useEffect, useSyncExternalStore } from "react";
import { liveQuery } from "dexie";
import { lifeQueueState, syncLife } from "./life-sync";

const key = "jardim-life-cloud-consent-v1";
const event = "jardim-life-cloud-consent";

function enabled() {
  try { return localStorage.getItem(key) === "yes"; } catch { return false; }
}

export function setLifeAutoSync(enabledValue: boolean) {
  try {
    if (enabledValue) localStorage.setItem(key, "yes");
    else localStorage.removeItem(key);
  } catch {
    // No persistent consent means no automatic transfer.
  }
  window.dispatchEvent(new Event(event));
}

function subscribe(callback: () => void) {
  window.addEventListener(event, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(event, callback);
    window.removeEventListener("storage", callback);
  };
}

export function useLifeAutoSyncConsent() {
  return useSyncExternalStore(subscribe, enabled, () => false);
}

// Only mounted inside authenticated LIFE after the existing migration.
// No background sync assumption on Safari; durable intents survive closing the tab.
export function useLifeAutoSync() {
  const consent = useLifeAutoSyncConsent();
  useEffect(() => {
    if (!consent || !navigator.locks) return;
    let stopped = false;
    let running = false;
    let wakeAfterRun = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let scheduledAt = Infinity;
    let previous = "";
    const allowed = () => !stopped && enabled() && navigator.onLine && document.visibilityState === "visible";

    function clearWake() {
      clearTimeout(timer);
      timer = undefined;
      scheduledAt = Infinity;
    }
    function schedule(delay: number) {
      if (!allowed()) return;
      const due = Date.now() + Math.max(750, delay);
      if (due >= scheduledAt) return;
      clearWake();
      scheduledAt = due;
      timer = setTimeout(() => {
        clearWake();
        void run();
      }, Math.max(0, due - Date.now()));
    }
    async function run() {
      if (!allowed()) return;
      if (running) {
        wakeAfterRun = true;
        return;
      }
      running = true;
      try { await syncLife(allowed); }
      catch { /* The journal and backoff survive browser closure. */ }
      finally {
        running = false;
        if (wakeAfterRun) {
          wakeAfterRun = false;
          schedule(1000);
        }
      }
    }

    // Wake when a durable local edit has not been staged, or a retry becomes due.
    // Do not wake repeatedly for paused/conflicting records or reset their backoff.
    const subscription = liveQuery(lifeQueueState).subscribe({
      next: (queue) => {
        if (queue.signature === previous) return;
        previous = queue.signature;
        clearWake();
        if (queue.unstaged) schedule(750);
        else if (queue.nextAt !== undefined) schedule(queue.nextAt - Date.now());
      },
      error: () => { /* Periodic and manual recovery remain available. */ },
    });
    const trigger = () => { void run(); };
    const reconnect = () => {
      // The queue might not have changed while offline; reschedule its persisted retry.
      void lifeQueueState().then((queue) => {
        if (queue.unstaged) schedule(750);
        else if (queue.nextAt !== undefined) schedule(queue.nextAt - Date.now());
      }).catch(() => undefined);
      trigger();
    };
    const interval = window.setInterval(trigger, 30000);
    window.addEventListener("online", reconnect);
    window.addEventListener("pageshow", reconnect);
    document.addEventListener("visibilitychange", reconnect);
    reconnect();
    return () => {
      stopped = true;
      clearWake();
      subscription.unsubscribe();
      window.clearInterval(interval);
      window.removeEventListener("online", reconnect);
      window.removeEventListener("pageshow", reconnect);
      document.removeEventListener("visibilitychange", reconnect);
    };
  }, [consent]);
}
