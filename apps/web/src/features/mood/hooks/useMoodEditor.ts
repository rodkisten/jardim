import { useState } from "react";
import { dayKey, moodDB, type MoodEntry } from "../../../utils/mood-db";
export function useMoodEditor() {
  const [mood, setMood] = useState(3),
    [energy, setEnergy] = useState(3),
    [anxiety, setAnxiety] = useState(3),
    [sleep, setSleep] = useState(""),
    [feelings, setFeelings] = useState<string[]>([]),
    [note, setNote] = useState(""),
    [custom, setCustom] = useState(""),
    [editing, setEditing] = useState<MoodEntry | null>(null),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  function reset() {
    setEditing(null);
    setMood(3);
    setEnergy(3);
    setAnxiety(3);
    setSleep("");
    setFeelings([]);
    setNote("");
    setCustom("");
  }
  async function save() {
    setBusy(true);
    setMessage("");
    try {
      const now = new Date();
      await moodDB.entries.put({
        id: editing?.id ?? crypto.randomUUID(),
        createdAt: editing?.createdAt ?? now.toISOString(),
        day: editing?.day ?? dayKey(now),
        mood,
        energy,
        anxiety,
        sleep: sleep === "" ? null : Number(sleep),
        feelings,
        note: note.trim(),
      });
      reset();
      setMessage("Registro guardado neste dispositivo.");
    } catch {
      setMessage("Não foi possível salvar. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }
  function edit(e: MoodEntry) {
    setEditing(e);
    setMood(e.mood);
    setEnergy(e.energy);
    setAnxiety(e.anxiety);
    setSleep(e.sleep === null ? "" : String(e.sleep));
    setFeelings(e.feelings);
    setNote(e.note);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  return {
    mood,
    setMood,
    energy,
    setEnergy,
    anxiety,
    setAnxiety,
    sleep,
    setSleep,
    feelings,
    setFeelings,
    note,
    setNote,
    custom,
    setCustom,
    editing,
    message,
    setMessage,
    busy,
    reset,
    save,
    edit,
  };
}
