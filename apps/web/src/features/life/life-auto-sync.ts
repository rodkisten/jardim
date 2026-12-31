import { useEffect, useSyncExternalStore } from "react";
import { syncLife } from "./life-sync";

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
    const allowed = () => !stopped && enabled() && navigator.onLine && document.visibilityState === "visible";
    async function run() {
      if (!allowed() || running) return;
      running = true;
      try { await syncLife(allowed); } catch { /* Leave the durable queue for retry. */ }
      finally { running = false; }
    }
    const trigger = () => { void run(); };
    const timer = window.setInterval(trigger, 30000);
    window.addEventListener("online", trigger);
    document.addEventListener("visibilitychange", trigger);
    trigger();
    return () => {
      stopped = true;
      window.clearInterval(timer);
      window.removeEventListener("online", trigger);
      document.removeEventListener("visibilitychange", trigger);
    };
  }, [consent]);
}
