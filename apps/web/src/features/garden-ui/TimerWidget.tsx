import { useEffect, useState } from "react";
import type { GardenBlock } from "./schema";

function formatTime(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  return [hours, minutes, rest]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}

export function TimerWidget({
  block,
}: {
  block: Extract<GardenBlock, { type: "timer" }>;
}) {
  const [remaining, setRemaining] = useState(block.seconds * 1000);
  const [deadline, setDeadline] = useState<number | null>(null);
  useEffect(() => {
    if (deadline === null) return;
    const tick = () => {
      const next = Math.max(0, deadline - Date.now());
      setRemaining(next);
      if (next === 0) setDeadline(null);
    };
    const interval = window.setInterval(tick, 100);
    return () => window.clearInterval(interval);
  }, [deadline]);
  function toggle() {
    if (deadline !== null) {
      setRemaining(Math.max(0, deadline - Date.now()));
      setDeadline(null);
    } else if (remaining > 0) {
      setDeadline(Date.now() + remaining);
    }
  }
  function reset() {
    setDeadline(null);
    setRemaining(block.seconds * 1000);
  }
  return (
    <section className="space-y-3 rounded-xl border border-border p-3">
      <h3 className="text-sm font-medium">{block.title}</h3>
      <p
        role="timer"
        className="text-center text-3xl font-semibold tabular-nums"
      >
        {formatTime(Math.ceil(remaining / 1000))}
      </p>
      <progress
        aria-label="Tempo decorrido"
        className="h-2 w-full accent-foreground"
        value={block.seconds * 1000 - remaining}
        max={block.seconds * 1000}
      />
      <div className="flex justify-center gap-2">
        <button
          type="button"
          disabled={remaining === 0}
          onClick={toggle}
          className="rounded-md border border-border px-3 py-2 text-sm disabled:opacity-40"
        >
          {deadline !== null ? "Pausar" : "Iniciar"}
        </button>
        <button
          type="button"
          onClick={reset}
          className="rounded-md border border-border px-3 py-2 text-sm"
        >
          Reset
        </button>
      </div>
      <p role="status" className="text-center text-xs text-muted-foreground">
        {remaining === 0
          ? "Tempo encerrado"
          : deadline !== null
            ? "Executando"
            : "Parado"}
      </p>
    </section>
  );
}
