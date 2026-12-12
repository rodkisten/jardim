import { useEffect, useState } from "react";
import { liveQuery } from "dexie";
import type { Mutation, Snapshot } from "@rodkisten/jardim-contracts";
import { db } from "../../../utils/db";
type Conflict = { memoryId: string; operation: Mutation; remote: Snapshot };
export function useConflictsPage() {
  const [items, setItems] = useState<Conflict[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true);
  useEffect(() => {
    const sub = liveQuery(() => db.conflicts.toArray()).subscribe({
      next: (rows) => {
        setItems(rows);
        setLoading(false);
      },
      error: () => {
        setError("Não foi possível ler conflitos.");
        setLoading(false);
      },
    });
    return () => sub.unsubscribe();
  }, []);
  async function resolve(id: string, choice: "local" | "remote") {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await db.resolve(id, choice);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Falha ao resolver conflito.",
      );
    } finally {
      setBusy(false);
    }
  }
  return { items, error, busy, loading, resolve };
}
