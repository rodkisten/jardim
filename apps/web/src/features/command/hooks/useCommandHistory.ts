import { useEffect, useState } from "react";
import { commandDB, type CommandPreference } from "../lib/storage";

export function useCommandHistory(open: boolean) {
  const [history, setHistory] = useState<CommandPreference[]>([]);
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    if (open)
      void commandDB.preferences
        .toArray()
        .then(setHistory)
        .catch(() => setStorageError(true));
  }, [open]);
  async function remember(key: string, favorite?: boolean) {
    try {
      await commandDB.transaction("rw", commandDB.preferences, async () => {
        const old = await commandDB.preferences.get(key);
        await commandDB.preferences.put({
          key,
          favorite: favorite ?? old?.favorite ?? false,
          usedAt: favorite === undefined ? Date.now() : (old?.usedAt ?? 0),
        });
      });
      setHistory(await commandDB.preferences.toArray());
    } catch {
      setStorageError(true);
    }
  }
  return { history, storageError, remember };
}
