import { useEffect, useState } from "react";
import { liveQuery } from "dexie";
import {
  inbox,
  syncInbox,
  type InboxItem,
  type Decision,
} from "../../../utils/inbox";

export function useInboxPage() {
  const [items, setItems] = useState<InboxItem[]>([]),
    [pending, setPending] = useState<Decision[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function refresh() {
    setBusy(true);
    try {
      await syncInbox();
      setError("");
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    const a = liveQuery(() => inbox.items.toArray()).subscribe({
      next: setItems,
      error: () => setError("Falha no armazenamento"),
    });
    const b = liveQuery(() => inbox.decisions.toArray()).subscribe({
      next: setPending,
      error: () => setError("Falha no armazenamento"),
    });
    const online = () => void refresh();
    online();
    window.addEventListener("online", online);
    return () => {
      a.unsubscribe();
      b.unsubscribe();
      window.removeEventListener("online", online);
    };
  }, []);
  async function decide(id: string, decision: Decision["decision"]) {
    try {
      await inbox.decisions.put({ id, decision });
      await refresh();
    } catch (e) {
      setError(String(e));
    }
  }
  return { items, pending, error, busy, refresh, decide };
}
