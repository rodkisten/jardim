import { liveQuery } from "dexie";
import { useEffect, useState, useSyncExternalStore } from "react";
import { syncDB, type GardenValues as Values } from "../../utils/cloud-sync";
import {
  gardenCollection,
  gardenFits,
  gardenMutation,
  migrateGardenState,
} from "../../utils/garden-sync";
import {
  gardenSyncEnabled,
  gardenSyncEvent,
} from "../../utils/garden-sync-consent";
import { canonical } from "../../utils/cloud-sync-equality";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(gardenSyncEvent, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(gardenSyncEvent, callback);
  };
}
export function useGardenSyncConsent() {
  return useSyncExternalStore(subscribe, gardenSyncEnabled, () => false);
}

// Published widgets observe the same durable record across tabs; previews stay in memory.
export function useGardenState(scope: string | undefined, id: string) {
  const key = scope ? JSON.stringify([scope, id]) : "";
  const [values, setValues] = useState<Values>({});
  const [ready, setReady] = useState(!key);
  const [error, setError] = useState("");
  const [syncState, setSyncState] = useState("");
  const enabled = useGardenSyncConsent();
  useEffect(() => {
    if (!key) return;
    let active = true;
    let unsubscribe: (() => void) | undefined;
    void migrateGardenState(key)
      .then(() => {
        if (!active) return;
        const subscription = liveQuery(async () => {
          const row = await syncDB.garden.get(key);
          const baseline = await syncDB.baseline.get([gardenCollection, key]);
          const queued = await syncDB.outbox
            .where("[collection+id]")
            .equals([gardenCollection, key])
            .toArray();
          const current = row?.values ?? {};
          const status = queued.some((q) => q.state !== "pending")
            ? "Conflito de sincronização"
            : !enabled
              ? "Neste dispositivo"
              : row?.values &&
                  !gardenFits(
                    gardenMutation(
                      key,
                      current,
                      Number(baseline?.revision ?? 0),
                    ),
                  )
                ? "Guardado localmente · excede o limite da nuvem"
                : queued.length ||
                    (row?.values &&
                      canonical({ values: current }) !==
                        canonical(baseline?.payload))
                  ? "Aguardando sincronização"
                  : baseline && !baseline.deleted
                    ? "Sincronizado"
                    : "";
          return { values: current, status };
        }).subscribe({
          next: (result) => {
            if (active) {
              setValues(result.values);
              setSyncState(result.status);
              setReady(true);
            }
          },
          error: () => {
            if (active) setError("Estado local indisponível.");
          },
        });
        unsubscribe = () => subscription.unsubscribe();
      })
      .catch(() => {
        if (active) setError("Estado local indisponível.");
      });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [key, enabled]);
  async function update(next: Values | ((current: Values) => Values)) {
    const patch = (current: Values) =>
      typeof next === "function" ? next(current) : next;
    if (!key) {
      setValues((v) => ({ ...v, ...patch(v) }));
      return true;
    }
    try {
      await syncDB.transaction("rw", syncDB.garden, async () => {
        const row = await syncDB.garden.get(key);
        await syncDB.garden.put({
          key,
          values: { ...row?.values, ...patch(row?.values ?? {}) },
        });
      });
      setError("");
      return true;
    } catch {
      setError("Não foi possível salvar o estado local.");
      return false;
    }
  }
  return { values, update, ready, error, syncState };
}
