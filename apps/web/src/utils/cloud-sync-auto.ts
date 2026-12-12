import { pullCulturalLibrary } from "../features/cultural-import/pull";
import { flushCulturalSync } from "../features/cultural-import/sync";
import { gardenSyncEnabled, gardenSyncEvent } from "./garden-sync-consent";
import { gardenCollection, reconcileGardenState } from "./garden-sync";
import { useEffect, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { hydrateCloudRecords } from "./cloud-sync-hydration";
import { captureLocalChanges } from "./cloud-sync-capture";
import { syncReadings } from "./cloud-sync-readings";
import { flushSync } from "./cloud-sync";
import {
  syncStatus,
  reconcilePageSet,
  stageLocalRecords,
} from "./cloud-sync-orchestrator";
// v1 did not explicitly authorize applying remote records to local data.
const key = "jardim-cloud-auto-v2";
const event = "jardim-cloud-consent";
export function autoSyncEnabled() {
  try {
    return localStorage.getItem(key) === "yes";
  } catch {
    return false;
  }
}
export function setAutoSyncEnabled(enabled: boolean) {
  localStorage.removeItem("jardim-cloud-auto-v1");
  if (enabled) localStorage.setItem(key, "yes");
  else localStorage.removeItem(key);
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
export function useAutoSyncConsent() {
  return useSyncExternalStore(subscribe, autoSyncEnabled, () => false);
}
export function useCloudAutoSync() {
  const enabled = useAutoSyncConsent();
  const client = useQueryClient();
  useEffect(() => {
    if (!enabled || !navigator.locks) return;
    let stopped = false;
    let running = false;
    const allowed = () =>
      !stopped &&
      autoSyncEnabled() &&
      navigator.onLine &&
      document.visibilityState === "visible";
    async function run() {
      if (running || !allowed()) return;
      running = true;
      try {
        await flushCulturalSync(allowed).catch(() => undefined);
        await navigator.locks.request(
          "jardim-cloud-auto-cycle",
          { ifAvailable: true },
          async (lock) => {
            if (!lock || !allowed()) return;
            await pullCulturalLibrary(allowed).catch(() => undefined);
            if (!allowed() || !(await syncStatus()).ready || !allowed()) return;
            const astroComplete = await reconcilePageSet(
              "astro_profiles",
              allowed,
            );
            const promptsComplete =
              allowed() && (await reconcilePageSet("oracle_prompts", allowed));
            if (!astroComplete || !promptsComplete) return;
            if (allowed()) await hydrateCloudRecords(allowed);
            if (!allowed()) return;
            // Only stage new records after a complete remote scan, preserving remote conflicts.
            await stageLocalRecords("astro_profiles", allowed);
            if (!allowed()) return;
            await stageLocalRecords("oracle_prompts", allowed);
            if (!allowed()) return;
            if (await reconcilePageSet("oracle_history", allowed))
              await syncReadings(allowed);
            if (!allowed()) return;
            await captureLocalChanges();
            if (!allowed()) return;
            const gardenAllowed = () => allowed() && gardenSyncEnabled();
            if (
              gardenAllowed() &&
              (await reconcilePageSet(gardenCollection, gardenAllowed))
            )
              await reconcileGardenState(gardenAllowed);
            await flushSync(allowed);
            if (
              gardenAllowed() &&
              (await reconcilePageSet(gardenCollection, gardenAllowed))
            )
              await reconcileGardenState(gardenAllowed);
            if (!allowed()) return;
            await reconcilePageSet("astro_profiles", allowed);
            if (allowed()) await reconcilePageSet("oracle_prompts", allowed);
            if (allowed()) await hydrateCloudRecords(allowed);
          },
        );
      } catch {
        /* Preserve queue and retry on next foreground cycle. */
      } finally {
        running = false;
        void client.invalidateQueries({ queryKey: ["cloud-sync", "status"] });
      }
    }
    const trigger = () => {
      void run();
    };
    const timer = window.setInterval(trigger, 60000);
    window.addEventListener("online", trigger);
    window.addEventListener(gardenSyncEvent, trigger);
    document.addEventListener("visibilitychange", trigger);
    trigger();
    return () => {
      stopped = true;
      window.clearInterval(timer);
      window.removeEventListener("online", trigger);
      window.removeEventListener(gardenSyncEvent, trigger);
      document.removeEventListener("visibilitychange", trigger);
    };
  }, [enabled, client]);
}
