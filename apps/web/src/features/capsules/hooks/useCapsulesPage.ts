import { useEffect, useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { liveQuery } from "dexie";
import { Capsule } from "@rodkisten/jardim-contracts";
import { db } from "../../../utils/db";
import { useMemories } from "../../../hooks/useMemories";
import { localDay } from "../../../utils/timeline";
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
export function useCapsulesPage() {
  const state = useMemories(),
    [saved, setSaved] = useState<Capsule[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const { month = localDay(new Date(), zone).slice(0, 7), capsule: capsuleId } =
    useSearch({
      from: "/capsules",
    });
  const navigate = useNavigate({ from: "/capsules" });
  const selected = saved.find((item) => item.id === capsuleId);
  const setMonth = (value: string) =>
    void navigate({ search: (old) => ({ ...old, month: value || undefined }) });
  const setSelected = (value: Capsule) =>
    void navigate({ search: (old) => ({ ...old, capsule: value.id }) });
  useEffect(() => {
    const sub = liveQuery(() => db.capsules.toArray()).subscribe({
      next: (rows) => setSaved(rows.map((row) => row.payload)),
      error: () => setError("Não foi possível ler as cápsulas."),
    });
    return () => sub.unsubscribe();
  }, []);
  const memories = state.memories.filter(
    (memory) => localDay(memory.createdAt, zone).slice(0, 7) === month,
  );
  async function create() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const capsule = Capsule.parse({
        id: crypto.randomUUID(),
        month,
        title: "Cápsula de " + month,
        introduction: "",
        memories,
      });
      await db.capsules.add({ id: capsule.id, payload: capsule, uploaded: 0 });
      setSelected(capsule);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Não foi possível criar a cápsula.",
      );
    } finally {
      setBusy(false);
    }
  }
  return {
    state,
    saved,
    error,
    busy,
    month,
    selected,
    setMonth,
    setSelected,
    memories,
    create,
  };
}
